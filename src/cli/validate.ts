import { checkItinerary } from "../itinerary/load.ts";

export type ValidateIo = {
  readFile: (path: string) => string;
  readStdin: () => string;
};

export type ValidateResult = { code: number; stdout: string[]; stderr: string[] };

const usage = [
  "使い方: node validate.mjs <file>...",
  "<file> は旅程の JSON ファイル。- を指定すると標準入力を読む。",
  "すべて通れば終了コード 0、通らないものがあれば 1、引数の誤りは 2。",
];

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const isControl = (code: number): boolean =>
  code <= 0x1f ||
  (code >= 0x7f && code <= 0x9f) ||
  code === 0x061c ||
  (code >= 0x200b && code <= 0x200f) ||
  (code >= 0x2028 && code <= 0x202e) ||
  (code >= 0x2060 && code <= 0x2069) ||
  code === 0xfeff;

const escapeControls = (line: string): string =>
  Array.from(line, (char) => {
    const code = char.charCodeAt(0);
    return char.length === 1 && isControl(code) ? `\\u${code.toString(16).padStart(4, "0")}` : char;
  }).join("");

const stripBom = (text: string): string => (text.startsWith("\uFEFF") ? text.slice(1) : text);

const validate = (args: string[], io: ValidateIo): ValidateResult => {
  if (typeof Temporal === "undefined") {
    return {
      code: 2,
      stdout: [],
      stderr: ["この Node は Temporal に対応していません。Node 26 以上で実行してください。"],
    };
  }
  if (args.length === 1 && args[0] === "--help") {
    return { code: 0, stdout: usage, stderr: [] };
  }
  const unknownOption = args.find((arg) => arg.startsWith("-") && arg !== "-");
  if (args.length === 0 || unknownOption !== undefined) {
    const stderr =
      unknownOption === undefined ? usage : [`未知のオプション: ${unknownOption}`, ...usage];
    return { code: 2, stdout: [], stderr };
  }

  const stdout: string[] = [];
  const stderr: string[] = [];
  for (const arg of args) {
    const name = arg === "-" ? "<stdin>" : arg;

    let text: string;
    try {
      text = arg === "-" ? io.readStdin() : io.readFile(arg);
    } catch (error) {
      stderr.push(`${name}: 読み込めませんでした: ${messageOf(error)}`);
      continue;
    }

    let json: unknown;
    try {
      json = JSON.parse(stripBom(text));
    } catch (error) {
      stderr.push(`${name}: JSON として読み込めませんでした: ${messageOf(error)}`);
      continue;
    }

    const result = checkItinerary(json);
    if (result.type === "ok") {
      const count = result.group.entries.length;
      stdout.push(`ok: ${name} (Event ${count} 件)`);
    } else {
      for (const message of result.messages) {
        stderr.push(`${name}: ${message}`);
      }
    }
  }
  return { code: stderr.length === 0 ? 0 : 1, stdout, stderr };
};

export const runValidate = (args: string[], io: ValidateIo): ValidateResult => {
  const result = validate(args, io);
  return {
    code: result.code,
    stdout: result.stdout.map(escapeControls),
    stderr: result.stderr.map(escapeControls),
  };
};
