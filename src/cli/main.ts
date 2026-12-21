#!/usr/bin/env node
import { readFileSync } from "node:fs";
import process from "node:process";
import { runValidate } from "./validate.ts";

const result = runValidate(process.argv.slice(2), {
  readFile: (path) => readFileSync(path, "utf8"),
  readStdin: () => readFileSync(0, "utf8"),
});

for (const line of result.stdout) {
  process.stdout.write(`${line}\n`);
}
for (const line of result.stderr) {
  process.stderr.write(`${line}\n`);
}
process.exitCode = result.code;
