/** Runs Python with Pyodide, away from the page, so that a long calculation does not freeze it. */

import type { GameFile } from "./game-file.js";

/** What the page asks for. */
export type PythonRequest = {
  code: string;
  /** Code with the same number shares its variables. A new number starts from nothing. */
  session: number;
  /** Packages that Pyodide provides, loaded before the first run. */
  packages: string[];
  /** Address of a zip file with a pure Python package, also loaded before the first run. */
  archive?: string;
  /** Names of the variables whose games the page wants to draw. */
  games: string[];
};

/** What the worker answers: any number of outputs, and then the end of the run. */
export type PythonReply =
  | { type: "started" }
  | { type: "output"; text: string }
  | { type: "done"; succeeded: boolean; games: Record<string, GameFile> };

/** The part of Pyodide used here. */
type Pyodide = {
  setStdout(options: { batched: (text: string) => void }): void;
  setStderr(options: { batched: (text: string) => void }): void;
  loadPackage(names: string[]): Promise<unknown>;
  unpackArchive(data: ArrayBuffer, format: "zip", options: { extractDir: string }): void;
  runPython(code: string): unknown;
};

/** The functions defined in `HELPERS`. */
type Helpers = {
  run(code: string, session: number): Promise<boolean>;
  games(names: string): string;
};

const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/pyodide.mjs";
const PACKAGE_FOLDER = "/packages";

const HELPERS = `
import json, sys, traceback
from types import SimpleNamespace
from pyodide.code import eval_code_async

sys.path.append("${PACKAGE_FOLDER}")
current = None
variables = {}

async def run(code, session):
    """Run the code, show its last expression or its error, and say whether it worked."""
    global current, variables
    if session != current:
        current, variables = session, {"__name__": "__main__"}
    try:
        value = await eval_code_async(code, variables, filename="<example>")
    except BaseException as error:
        # The calls that come before the example are not of interest to the reader.
        calls = error.__traceback__
        while calls and calls.tb_frame.f_code.co_filename != "<example>":
            calls = calls.tb_next
        print("".join(traceback.format_exception(type(error), error, calls)).rstrip())
        return False
    if value is not None:
        print(repr(value))
    return True

def games(names):
    """The variables that are games, in the file format of tucoopy."""
    found = {}
    for name in json.loads(names):
        game = variables.get(name)
        if hasattr(game, "n_players") and hasattr(game, "value"):
            n = game.n_players
            labels = getattr(game, "player_labels", None) or [str(i + 1) for i in range(n)]
            values = [{"coalition_mask": S, "value": float(game.value(S))} for S in range(1 << n)]
            found[name] = {
                "schema_version": "0.2.0",
                "game": {"n_players": n, "player_labels": list(labels), "characteristic_function": values},
            }
    return json.dumps(found)

SimpleNamespace(run=run, games=games)
`;

const reply = (message: PythonReply): void => globalThis.postMessage(message);

async function start({ packages, archive }: PythonRequest): Promise<Helpers> {
  const { loadPyodide } = (await import(PYODIDE)) as { loadPyodide(): Promise<Pyodide> };
  // The download of the archive does not depend on Pyodide, so both go at the same time.
  const [pyodide, data] = await Promise.all([loadPyodide(), archive ? download(archive) : undefined]);
  await pyodide.loadPackage(packages);
  if (data) pyodide.unpackArchive(data, "zip", { extractDir: PACKAGE_FOLDER });
  const batched = (text: string) => reply({ type: "output", text });
  pyodide.setStdout({ batched });
  pyodide.setStderr({ batched });
  return pyodide.runPython(HELPERS) as Helpers;
}

async function download(address: string): Promise<ArrayBuffer> {
  const response = await fetch(address);
  if (!response.ok) throw new Error(`${address}: ${response.status} ${response.statusText}`);
  return response.arrayBuffer();
}

let helpers: Promise<Helpers> | undefined;

globalThis.addEventListener("message", async ({ data: request }: MessageEvent<PythonRequest>) => {
  try {
    helpers ??= start(request);
    const { run, games } = await helpers;
    reply({ type: "started" });
    const succeeded = await run(request.code, request.session);
    reply({ type: "done", succeeded, games: JSON.parse(games(JSON.stringify(request.games))) });
  } catch (error) {
    helpers = undefined; // the next run tries to download again
    reply({ type: "output", text: String(error) });
    reply({ type: "done", succeeded: false, games: {} });
  }
});
