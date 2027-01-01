/** Turns the Python examples of a page into code that the reader can change and run. */

import { button, html } from "./dom.js";
import type { GameFile } from "./game-file.js";
import { redraw } from "./mount.js";
import type { PythonReply, PythonRequest } from "./python-worker.js";
import { pageCss } from "./style.js";

const texts = {
  en: {
    note: "The Python examples on this page can be edited and run here. The first run downloads Python, about 10 MB.",
    run: "Run",
    stop: "Stop",
    restore: "Restore",
    code: "Python code, editable",
    loading: "Downloading Python…",
    running: "Running…",
    stopped: "Stopped. The variables were lost, so the next run starts from the first example.",
    earlier: "An earlier example failed, and this one depends on it.",
    notDrawn: "The drawing on this page cannot show this game.",
  },
  pt: {
    note: "Os exemplos em Python desta página podem ser editados e executados aqui mesmo. A primeira execução baixa o Python, cerca de 10 MB.",
    run: "Executar",
    stop: "Parar",
    restore: "Restaurar",
    code: "Código em Python, editável",
    loading: "Baixando o Python…",
    running: "Executando…",
    stopped: "Execução interrompida. As variáveis se perderam, e a próxima execução recomeça do primeiro exemplo.",
    earlier: "Um exemplo anterior falhou, e este depende dele.",
    notDrawn: "O desenho desta página não consegue mostrar este jogo.",
  },
};
type Texts = (typeof texts)["en"];

const css = `
.toolbar{display:flex;gap:8px;align-items:center;margin:-.5em 0 1.2em;font:14px/1.45 system-ui,sans-serif;color:var(--ink)}
.toolbar button{margin:0}.toolbar span{color:var(--ink-2);font-size:13px}
pre{margin:-.4em 0 1.4em;color:var(--ink);padding:10px 14px;border-left:3px solid var(--s1);background:var(--field);overflow-x:auto;
  font:13px/1.5 ui-monospace,monospace;white-space:pre-wrap;overflow-wrap:anywhere}
pre.bad{border-color:var(--bad)}
[hidden]{display:none}`;

/** Settings of a page, the same for all of its examples. */
type Settings = Pick<PythonRequest, "session" | "packages" | "archive">;

/** The worker lives as long as the site is open, so Python is downloaded and started only once. */
let worker: Worker | undefined;

function createWorker(): Worker {
  // Browsers only start workers from the address of the page. A local script that imports the real one avoids this.
  const script = `import ${JSON.stringify(new URL("python-worker.js", import.meta.url).href)}`;
  const address = URL.createObjectURL(new Blob([script], { type: "text/javascript" }));
  return new Worker(address, { type: "module" });
}

/** One example: the code, its buttons and its output. */
class Example {
  /** The code of the last run that worked. */
  private done: string | undefined;
  private readonly original: Node[];
  private readonly runButton: HTMLButtonElement;
  private readonly restoreButton: HTMLButtonElement;
  private readonly status = html("span");
  private readonly output = html("pre");

  constructor(
    private readonly code: HTMLElement,
    private readonly text: Texts,
    onRun: () => void
  ) {
    this.original = [...code.cloneNode(true).childNodes];
    code.contentEditable = "plaintext-only";
    code.spellcheck = false;
    code.role = "textbox";
    code.ariaMultiLine = "true";
    code.ariaLabel = text.code;
    code.addEventListener("input", () => this.update());
    code.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey)) return;
      event.preventDefault();
      onRun();
    });

    this.runButton = button(text.run, onRun);
    this.runButton.classList.add("primary");
    this.runButton.title = "Ctrl + Enter";
    this.restoreButton = button(text.restore, () => this.restore());
    this.status.role = "status";
    this.output.hidden = true;

    const bar = html("div", "toolbar");
    bar.append(this.runButton, this.restoreButton, this.status);
    const style = html("style");
    style.textContent = pageCss("auto") + css;
    const host = html("div");
    host.attachShadow({ mode: "open" }).append(style, bar, this.output);
    (code.closest(".highlight") ?? code.parentElement ?? code).after(host);
    this.update();
  }

  get isDone(): boolean {
    return this.done === this.source;
  }

  private get source(): string {
    return this.code.textContent ?? "";
  }

  private restore(): void {
    this.code.replaceChildren(...this.original.map((node) => node.cloneNode(true)));
    this.update();
  }

  private update(): void {
    this.restoreButton.hidden = this.source === this.original.map((node) => node.textContent).join("");
  }

  /** Runs the code and says whether it worked. */
  run(settings: Settings, games: string[]): Promise<{ succeeded: boolean; games: Record<string, GameFile> }> {
    const { source, text } = this;
    const python = (worker ??= createWorker());
    this.clear();
    this.status.textContent = text.loading;
    python.postMessage({ ...settings, code: source, games } satisfies PythonRequest);

    return new Promise((resolve) => {
      python.onmessage = ({ data: reply }: MessageEvent<PythonReply>) => {
        if (reply.type === "started") this.status.textContent = text.running;
        else if (reply.type === "output") this.write(reply.text);
        else {
          this.status.textContent = "";
          this.output.classList.toggle("bad", !reply.succeeded);
          if (reply.succeeded) this.done = source;
          resolve(reply);
        }
      };
    });
  }

  /** Erases the output of the last run. */
  clear(): void {
    this.done = undefined;
    this.output.textContent = "";
    this.output.hidden = true;
  }

  private write(text: string): void {
    this.output.hidden = false;
    this.output.append(`${text}\n`);
  }

  /** The example has to run again before the ones that depend on it. */
  forget(): void {
    this.done = undefined;
  }

  say(message: string): void {
    this.status.textContent = message;
  }

  showStop(isRunning: boolean): void {
    this.runButton.textContent = isRunning ? this.text.stop : this.text.run;
  }

  disable(isDisabled: boolean): void {
    this.runButton.disabled = isDisabled;
  }
}

let sessions = 0;

/**
 * Makes the Python examples of the page editable and runnable, if the page has an element with `data-python`.
 *
 * The element receives a note that explains this to the reader, and may have:
 *
 * - `data-packages`: packages of Pyodide to load, separated by spaces.
 * - `data-archive`: address of a zip file with one more package.
 *
 * The examples share their variables. Running one of them starts from the first one that did not run yet or was
 * changed. A drawing with `data-python-game="g"` shows the game in the variable `g` after each run.
 */
export function mountPython(page: ParentNode = document): void {
  const marker = page.querySelector<HTMLElement>("[data-python]");
  if (!marker || marker.textContent) return;
  const text = texts[document.documentElement.lang.toLowerCase().startsWith("pt") ? "pt" : "en"];
  marker.textContent = text.note;

  const { packages = "", archive } = marker.dataset;
  const settings: Settings = {
    session: ++sessions,
    packages: packages.split(" ").filter(Boolean),
    // The worker has another address, so it cannot complete a relative one.
    archive: archive && new URL(archive, document.baseURI).href,
  };
  const drawings = [...page.querySelectorAll<HTMLElement>("[data-python-game]")];
  const games = drawings.map((drawing) => drawing.dataset.pythonGame ?? "");

  let running: Example | undefined;

  async function run(example: Example): Promise<void> {
    if (running) {
      if (running === example) stop();
      return;
    }
    running = example;
    for (const other of examples) other.disable(other !== example);
    example.clear();
    example.showStop(true);
    // `example` itself is not done, because it was just cleared.
    const first = examples.findIndex((one) => !one.isDone);
    for (let i = first; i <= examples.indexOf(example); i++) {
      const next = examples[i];
      // The later examples may use variables that this one changes.
      for (const later of examples.slice(i + 1)) later.forget();
      const result = await next.run(settings, games);
      if (!result.succeeded) {
        if (next !== example) example.say(text.earlier);
        break;
      }
      try {
        for (const drawing of drawings) {
          const game = result.games[drawing.dataset.pythonGame ?? ""];
          if (game) redraw(drawing, game);
        }
      } catch {
        next.say(text.notDrawn); // such as a game with another number of players
      }
    }
    finish();
  }

  function stop(): void {
    worker?.terminate(); // the only way to interrupt a calculation
    worker = undefined;
    for (const example of examples) {
      example.forget();
      example.say("");
    }
    running?.say(text.stopped);
    finish();
  }

  function finish(): void {
    running?.showStop(false);
    running = undefined;
    for (const example of examples) example.disable(false);
  }

  const examples: Example[] = [...page.querySelectorAll<HTMLElement>(":is(.language-python,.language-py) code")].map(
    (code) => {
      const example: Example = new Example(code, text, () => void run(example));
      return example;
    }
  );
}
