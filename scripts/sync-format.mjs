// Copies the JSON format (schemas and example specs) from the tucoopy repository, where it is defined.
//
//   node scripts/sync-format.mjs [path to tucoopy]           update the copies
//   node scripts/sync-format.mjs --check [path to tucoopy]   fail if they are out of date
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const check = args.includes("--check");
const tucoopy = path.resolve(args.find((a) => a !== "--check") ?? path.join(root, "..", "tucoopy"));

const folders = [
  [path.join(tucoopy, "src", "tucoopy", "io", "schemas"), path.join(root, "schema")],
  [path.join(tucoopy, "tests", "specs"), path.join(root, "test", "specs")],
];
const jsonFiles = async (dir) => (await readdir(dir).catch(() => [])).filter((f) => f.endsWith(".json")).sort();
const read = async (file) => (await readFile(file, "utf8").catch(() => "")).replaceAll("\r\n", "\n");

const outdated = [];
for (const [from, to] of folders) {
  const source = await jsonFiles(from);
  if (source.length === 0) throw new Error(`No JSON files in ${from}`);
  await mkdir(to, { recursive: true });
  for (const name of source) {
    const text = await read(path.join(from, name));
    if (text === (await read(path.join(to, name)))) continue;
    outdated.push(path.relative(root, path.join(to, name)));
    if (!check) await writeFile(path.join(to, name), text);
  }
  for (const name of await jsonFiles(to)) {
    if (!source.includes(name)) outdated.push(`${path.relative(root, path.join(to, name))} (not in tucoopy)`);
  }
}

if (outdated.length === 0) console.log("The JSON format is up to date.");
else {
  console.log(`${check ? "Out of date" : "Updated"}:\n${outdated.map((f) => `- ${f}`).join("\n")}`);
  if (check) {
    console.log("Run `npm run sync:format` with tucoopy checked out next to this repository.");
    process.exitCode = 1;
  }
}
