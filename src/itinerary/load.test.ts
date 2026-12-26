import { afterEach, describe, expect, test, vi } from "vitest";
import { checkpoint, group, stay } from "./fixtures.ts";
import { loadItinerary } from "./load.ts";

const baseUrl = "https://example.com/app/";

type Call = { input: unknown; init: RequestInit | undefined };

const respondWith = (body: BodyInit | null, status = 200) => {
  const calls: Call[] = [];
  const fetcher: typeof fetch = async (input, init) => {
    calls.push({ input, init });
    return new Response(body, { status });
  };
  return { calls, fetcher };
};

const respondWithJson = (value: unknown, status = 200) =>
  respondWith(JSON.stringify(value), status);

const failing = (error: unknown) => {
  const calls: Call[] = [];
  const fetcher: typeof fetch = async (input, init) => {
    calls.push({ input, init });
    throw error;
  };
  return { calls, fetcher };
};

describe("loadItinerary: 成功", () => {
  test("相対 URL を baseUrl で解決して取得する", async () => {
    const { calls, fetcher } = respondWithJson(group);
    const result = await loadItinerary("/data/a.json", {
      baseUrl,
      fetch: fetcher,
    });
    expect(calls.map((call) => String(call.input))).toEqual([
      "https://example.com/data/a.json",
    ]);
    expect(result.type).toBe("ok");
    if (result.type === "ok") {
      expect(result.group.title).toBe("山登り");
      expect(result.items).toHaveLength(2);
    }
  });

  test("絶対 URL はそのまま取得する", async () => {
    const { calls, fetcher } = respondWithJson(group);
    const result = await loadItinerary("http://other.example.org/b.json", {
      baseUrl,
      fetch: fetcher,
    });
    expect(calls.map((call) => String(call.input))).toEqual([
      "http://other.example.org/b.json",
    ]);
    expect(result.type).toBe("ok");
    if (result.type === "ok") {
      expect(result.group.title).toBe("山登り");
      expect(result.items).toHaveLength(2);
    }
  });
});

describe("loadItinerary: url", () => {
  test.each([
    ["javascript:alert(1)"],
    ["data:application/json,{}"],
    ["file:///etc/passwd"],
    ["http://[invalid"],
  ])("%s は fetch を呼ばずに url で失敗する", async (src) => {
    const { calls, fetcher } = respondWithJson(group);
    const result = await loadItinerary(src, { baseUrl, fetch: fetcher });
    expect(calls).toHaveLength(0);
    expect(result).toMatchObject({ type: "error", reason: "url" });
    const messages = result.type === "error" ? result.messages : [];
    expect(messages).toHaveLength(1);
    if (src === "http://[invalid") {
      expect(messages[0]).toMatch(/^URL を解決できませんでした/);
    } else {
      expect(messages[0]).toContain("http: または https:");
    }
  });

  test("baseUrl が解決できない場合も url で失敗する", async () => {
    const { calls, fetcher } = respondWithJson(group);
    const result = await loadItinerary("a.json", {
      baseUrl: "not a url",
      fetch: fetcher,
    });
    expect(calls).toHaveLength(0);
    expect(result).toMatchObject({ type: "error", reason: "url" });
    const messages = result.type === "error" ? result.messages : [];
    expect(messages).toHaveLength(1);
    expect(messages[0]).toMatch(/^URL を解決できませんでした/);
  });
});

describe("loadItinerary: fetch", () => {
  test("404 は HTTP ステータスつきで fetch として失敗する", async () => {
    const { fetcher } = respondWith("not found", 404);
    const result = await loadItinerary("/a.json", { baseUrl, fetch: fetcher });
    expect(result).toMatchObject({ type: "error", reason: "fetch" });
    expect(result.type === "error" && result.messages.join("\n")).toContain(
      "404",
    );
    expect(result.type === "error" && result.messages).toHaveLength(1);
  });

  test("fetch が Error を投げた場合はそのメッセージを含める", async () => {
    const { fetcher } = failing(new TypeError("network down"));
    const result = await loadItinerary("/a.json", { baseUrl, fetch: fetcher });
    expect(result).toMatchObject({ type: "error", reason: "fetch" });
    expect(result.type === "error" && result.messages.join("\n")).toContain(
      "network down",
    );
    const messages = result.type === "error" ? result.messages : [];
    expect(messages).toHaveLength(2);
    expect(messages[1]).toContain("CORS");
  });

  test("fetch が Error 以外を投げても reject しない", async () => {
    const { fetcher } = failing("boom");
    const result = await loadItinerary("/a.json", { baseUrl, fetch: fetcher });
    expect(result).toMatchObject({ type: "error", reason: "fetch" });
    expect(result.type === "error" && result.messages.join("\n")).toContain(
      "boom",
    );
  });
});

describe("loadItinerary: json", () => {
  test("JSON でない本文は json で失敗する", async () => {
    const { fetcher } = respondWith("<html>not json</html>");
    const result = await loadItinerary("/a.json", { baseUrl, fetch: fetcher });
    expect(result).toMatchObject({ type: "error", reason: "json" });
    const messages = result.type === "error" ? result.messages : [];
    expect(messages).toHaveLength(1);
    expect(messages[0]).toMatch(/^JSON として読み込めませんでした/);
  });
});

describe("loadItinerary: schema", () => {
  test("entries が空なら entries の行が出る", async () => {
    const { fetcher } = respondWithJson({ ...group, entries: [] });
    const result = await loadItinerary("/a.json", { baseUrl, fetch: fetcher });
    expect(result).toMatchObject({ type: "error", reason: "schema" });
    expect(result.type === "error" && result.messages).toEqual([
      "entries: Must not be empty.",
    ]);
  });

  test("uid の重複は entries[1].uid の形の行になる", async () => {
    const { fetcher } = respondWithJson({
      ...group,
      entries: [checkpoint, { ...stay, uid: checkpoint.uid }],
    });
    const result = await loadItinerary("/a.json", { baseUrl, fetch: fetcher });
    expect(result).toMatchObject({ type: "error", reason: "schema" });
    expect(result.type === "error" && result.messages).toEqual([
      "entries[1].uid: Must not be duplicated.",
    ]);
  });

  test("ansanloms.org:cutoff の time の誤りはキーがそのまま path に出る", async () => {
    const broken = {
      ...checkpoint,
      "ansanloms.org:cutoff": { time: "24:00", action: "Close the gate" },
    };
    const { fetcher } = respondWithJson({ ...group, entries: [broken] });
    const result = await loadItinerary("/a.json", { baseUrl, fetch: fetcher });
    expect(result).toMatchObject({ type: "error", reason: "schema" });
    const messages = result.type === "error" ? result.messages : [];
    expect(messages).toHaveLength(1);
    expect(messages[0]).toMatch(/^entries\[0\]\.ansanloms\.org:cutoff\.time: /);
  });

  test("title が無ければ path はキーだけになる", async () => {
    const { title: _title, ...withoutTitle } = group;
    const { fetcher } = respondWithJson(withoutTitle);
    const result = await loadItinerary("/a.json", { baseUrl, fetch: fetcher });
    expect(result.type === "error" && result.messages).toEqual([
      "title: Must be set.",
    ]);
  });

  test("オブジェクトでない JSON は path の無い行になる", async () => {
    const { fetcher } = respondWithJson([1, 2]);
    const result = await loadItinerary("/a.json", { baseUrl, fetch: fetcher });
    expect(result).toMatchObject({ type: "error", reason: "schema" });
    const messages = result.type === "error" ? result.messages : [];
    expect(messages).toHaveLength(1);
    expect(messages[0]).not.toContain(": ");
  });
});

describe("loadItinerary: convert", () => {
  test("timeZone が Factory で duration のある Event は convert で失敗する", async () => {
    const factory = { ...stay, timeZone: "Factory" };
    const { fetcher } = respondWithJson({ ...group, entries: [factory] });
    const result = await loadItinerary("/a.json", { baseUrl, fetch: fetcher });
    expect(result).toMatchObject({ type: "error", reason: "convert" });
    const messages = result.type === "error" ? result.messages : [];
    expect(messages).toHaveLength(1);
    expect(messages[0]).not.toBe("");
  });

  describe("Temporal が無い環境", () => {
    const message =
      "このブラウザは Temporal に対応していません。iOS と iPadOS は 27.3 以上、Chrome は 144 以上、Firefox は 139 以上で開いてください。";

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    test("有効な旅程でも fetch を呼ばずに convert で失敗する", async () => {
      vi.stubGlobal("Temporal", undefined);
      const { calls, fetcher } = respondWithJson(group);
      const result = await loadItinerary("/a.json", {
        baseUrl,
        fetch: fetcher,
      });
      expect(calls).toHaveLength(0);
      expect(result).toEqual({
        type: "error",
        reason: "convert",
        messages: [message],
      });
    });

    test("検査の誤りがある旅程でも schema ではなく convert を返す", async () => {
      vi.stubGlobal("Temporal", undefined);
      const { calls, fetcher } = respondWithJson({ ...group, entries: [] });
      const result = await loadItinerary("/a.json", {
        baseUrl,
        fetch: fetcher,
      });
      expect(calls).toHaveLength(0);
      expect(result).toEqual({
        type: "error",
        reason: "convert",
        messages: [message],
      });
    });

    test("src が不正でも url ではなく convert を返す", async () => {
      vi.stubGlobal("Temporal", undefined);
      const { calls, fetcher } = respondWithJson(group);
      const result = await loadItinerary("javascript:alert(1)", {
        baseUrl,
        fetch: fetcher,
      });
      expect(calls).toHaveLength(0);
      expect(result).toEqual({
        type: "error",
        reason: "convert",
        messages: [message],
      });
    });
  });
});

describe("loadItinerary: 複数の issue", () => {
  test("issue の数だけ messages が出る", async () => {
    const { title: _title, ...withoutTitle } = group;
    const { fetcher } = respondWithJson({
      ...withoutTitle,
      entries: [checkpoint, { ...stay, uid: checkpoint.uid }],
    });
    const result = await loadItinerary("/a.json", { baseUrl, fetch: fetcher });
    expect(result).toMatchObject({ type: "error", reason: "schema" });
    const messages = result.type === "error" ? result.messages : [];
    expect(messages).toHaveLength(2);
    expect(messages.some((message) => message.startsWith("title: "))).toBe(
      true,
    );
    expect(
      messages.some((message) => message.startsWith("entries[1].uid: ")),
    ).toBe(true);
  });
});
