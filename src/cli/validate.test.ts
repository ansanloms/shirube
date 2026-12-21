import { describe, expect, test, vi } from "vitest";
import { runValidate } from "./validate.ts";

const checkpoint = {
  "@type": "Event",
  uid: "7c1b2a40-5e0d-4f6a-9b3c-1d2e3f4a5b6c",
  updated: "2024-05-01T00:00:00Z",
  title: "山頂",
  start: "2024-05-03T09:00:00",
  timeZone: "Asia/Tokyo",
  keywords: { checkpoint: true },
};
const stay = {
  ...checkpoint,
  uid: "0e9d8c7b-6a5f-4e3d-8c2b-1a0f9e8d7c6b",
  title: "駐車場",
  start: "2024-05-03T10:00:00",
  duration: "PT1H",
  keywords: { stay: true },
};
const group = {
  "@type": "Group",
  version: "2.0",
  uid: "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
  updated: "2024-05-01T00:00:00Z",
  title: "山登り",
  entries: [checkpoint, stay],
};
const duplicated = { ...group, entries: [checkpoint, { ...stay, uid: checkpoint.uid }] };

const io = (files: Record<string, string>, stdin = "") => ({
  readFile: (path: string) => {
    const text = files[path];
    if (text === undefined) {
      throw new Error(`ENOENT: ${path}`);
    }
    return text;
  },
  readStdin: () => stdin,
});

describe("runValidate", () => {
  test("通るファイルは ok の行を標準出力に出して 0 を返す", () => {
    const result = runValidate(["a.json"], io({ "a.json": JSON.stringify(group) }));
    expect(result).toEqual({ code: 0, stdout: ["ok: a.json (Event 2 件)"], stderr: [] });
  });

  test("通らないファイルは 1 件 1 行で標準エラー出力に出して 1 を返す", () => {
    const result = runValidate(["a.json"], io({ "a.json": JSON.stringify(duplicated) }));
    expect(result).toEqual({
      code: 1,
      stdout: [],
      stderr: ["a.json: entries[1].uid: Must not be duplicated."],
    });
  });

  test("複数ファイルで 1 つだけ通らなくても残りを検査して 1 を返す", () => {
    const result = runValidate(
      ["a.json", "b.json", "c.json"],
      io({
        "a.json": JSON.stringify(group),
        "b.json": JSON.stringify(duplicated),
        "c.json": JSON.stringify(group),
      }),
    );
    expect(result.code).toBe(1);
    expect(result.stdout).toEqual(["ok: a.json (Event 2 件)", "ok: c.json (Event 2 件)"]);
    expect(result.stderr).toEqual(["b.json: entries[1].uid: Must not be duplicated."]);
  });

  test("読めないファイルはそのファイルの誤りとして 1 行出して続ける", () => {
    const result = runValidate(["missing.json", "a.json"], io({ "a.json": JSON.stringify(group) }));
    expect(result.code).toBe(1);
    expect(result.stdout).toEqual(["ok: a.json (Event 2 件)"]);
    expect(result.stderr).toEqual(["missing.json: 読み込めませんでした: ENOENT: missing.json"]);
  });

  test("JSON でないファイルは JSON として読み込めなかった行を出す", () => {
    const result = runValidate(["a.json"], io({ "a.json": "{" }));
    expect(result.code).toBe(1);
    expect(result.stderr).toHaveLength(1);
    expect(result.stderr[0]).toMatch(/^a\.json: JSON として読み込めませんでした: /);
  });

  test("- は標準入力を読み、<stdin> と表示する", () => {
    const ok = runValidate(["-"], io({}, JSON.stringify(group)));
    expect(ok).toEqual({ code: 0, stdout: ["ok: <stdin> (Event 2 件)"], stderr: [] });
    const ng = runValidate(["-"], io({}, JSON.stringify(duplicated)));
    expect(ng.stderr).toEqual(["<stdin>: entries[1].uid: Must not be duplicated."]);
  });

  test("引数が無ければ使い方を標準エラー出力に出して 2 を返す", () => {
    const result = runValidate([], io({}));
    expect(result.code).toBe(2);
    expect(result.stdout).toEqual([]);
    expect(result.stderr[0]).toMatch(/^使い方: /);
    expect(result.stderr.length).toBeLessThanOrEqual(3);
  });

  test("--help は使い方を標準出力に出して 0 を返す", () => {
    const result = runValidate(["--help"], io({}));
    expect(result.code).toBe(0);
    expect(result.stderr).toEqual([]);
    expect(result.stdout[0]).toMatch(/^使い方: /);
    expect(result.stdout.length).toBeLessThanOrEqual(3);
  });

  test("未知のオプションは使い方を標準エラー出力に出して 2 を返す", () => {
    const result = runValidate(["--bogus", "a.json"], io({ "a.json": JSON.stringify(group) }));
    expect(result.code).toBe(2);
    expect(result.stdout).toEqual([]);
    expect(result.stderr.join("\n")).toContain("--bogus");
  });

  test("Temporal が無い Node では 1 行だけ出して 2 を返し、ファイルを読まない", () => {
    vi.stubGlobal("Temporal", undefined);
    try {
      const readFile = vi.fn(() => JSON.stringify(group));
      const result = runValidate(["a.json"], { readFile, readStdin: () => "" });
      expect(result).toEqual({
        code: 2,
        stdout: [],
        stderr: ["この Node は Temporal に対応していません。Node 26 以上で実行してください。"],
      });
      expect(readFile).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  test("先頭の BOM を取り除いて検査する", () => {
    const result = runValidate(["a.json"], io({ "a.json": `\uFEFF${JSON.stringify(group)}` }));
    expect(result).toEqual({ code: 0, stdout: ["ok: a.json (Event 2 件)"], stderr: [] });
  });

  test("ファイル名の改行は \\u000a に置き換えて 1 要素のままにする", () => {
    const result = runValidate(["a\nforged: x"], io({}));
    expect(result.stderr).toHaveLength(1);
    expect(result.stderr[0]).not.toContain("\n");
    expect(result.stderr[0].startsWith("a\\u000aforged: x: ")).toBe(true);
  });

  test("ファイル名の U+202E は \\u202e に置き換える", () => {
    const result = runValidate(["evil\u202Enosj.txt"], io({}));
    expect(result.stderr[0]).not.toContain("\u202E");
    expect(result.stderr[0].startsWith("evil\\u202enosj.txt: ")).toBe(true);
  });

  test.each([0x061c, 0x200b, 0x200f, 0x202a, 0x2060, 0x2069, 0xfeff])(
    "ファイル名の U+%s は出力に生で残らない",
    (code) => {
      const char = String.fromCharCode(code);
      const result = runValidate([`a${char}b.json`], io({}));
      expect(result.stderr[0]).not.toContain(char);
      expect(result.stderr[0].startsWith(`a\\u${code.toString(16).padStart(4, "0")}b.json: `)).toBe(
        true,
      );
    },
  );

  test.each([0x200a, 0x2010, 0x202f])("ファイル名の U+%s は置き換えない", (code) => {
    const char = String.fromCharCode(code);
    const result = runValidate([`a${char}b.json`], io({}));
    expect(result.stderr[0].startsWith(`a${char}b.json: `)).toBe(true);
  });

  test("links のキーの改行は出力に残らない", () => {
    const link = { "@type": "Link", href: "https://example.com/" };
    const withLinks = {
      ...group,
      entries: [{ ...checkpoint, links: { "l\nm": link } }, stay],
    };
    const result = runValidate(["a.json"], io({ "a.json": JSON.stringify(withLinks) }));
    for (const line of [...result.stdout, ...result.stderr]) {
      expect(line).not.toContain("\n");
    }
  });

  test("keywords のキーの ESC は \\u001b に置き換える", () => {
    const withKeyword = {
      ...group,
      entries: [{ ...checkpoint, keywords: { checkpoint: true, "a\u001bb": false } }, stay],
    };
    const result = runValidate(["a.json"], io({ "a.json": JSON.stringify(withKeyword) }));
    const output = [...result.stdout, ...result.stderr].join("\n");
    expect(output).not.toContain("\u001b");
    expect(output).toContain("\\u001b");
  });

  test("日本語のファイル名と ok の行は変えない", () => {
    const result = runValidate(["旅程.json"], io({ "旅程.json": JSON.stringify(group) }));
    expect(result.stdout).toEqual(["ok: 旅程.json (Event 2 件)"]);
  });
});
