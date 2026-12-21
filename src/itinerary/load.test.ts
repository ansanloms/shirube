import { afterEach, describe, expect, test, vi } from "vitest";
import { checkItinerary, loadItinerary } from "./load.ts";

const baseUrl = "https://example.com/app/";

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
    const result = await loadItinerary("/data/a.json", { baseUrl, fetch: fetcher });
    expect(calls.map((call) => String(call.input))).toEqual(["https://example.com/data/a.json"]);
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
    expect(calls.map((call) => String(call.input))).toEqual(["http://other.example.org/b.json"]);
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
    const result = await loadItinerary("a.json", { baseUrl: "not a url", fetch: fetcher });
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
    expect(result.type === "error" && result.messages.join("\n")).toContain("404");
    expect(result.type === "error" && result.messages).toHaveLength(1);
  });

  test("fetch が Error を投げた場合はそのメッセージを含める", async () => {
    const { fetcher } = failing(new TypeError("network down"));
    const result = await loadItinerary("/a.json", { baseUrl, fetch: fetcher });
    expect(result).toMatchObject({ type: "error", reason: "fetch" });
    expect(result.type === "error" && result.messages.join("\n")).toContain("network down");
    const messages = result.type === "error" ? result.messages : [];
    expect(messages).toHaveLength(2);
    expect(messages[1]).toContain("CORS");
  });

  test("fetch が Error 以外を投げても reject しない", async () => {
    const { fetcher } = failing("boom");
    const result = await loadItinerary("/a.json", { baseUrl, fetch: fetcher });
    expect(result).toMatchObject({ type: "error", reason: "fetch" });
    expect(result.type === "error" && result.messages.join("\n")).toContain("boom");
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
    expect(result.type === "error" && result.messages).toEqual(["entries: Must not be empty."]);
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
    expect(result.type === "error" && result.messages).toEqual(["title: Must be set."]);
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
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    test("有効な旅程は convert で失敗する", async () => {
      vi.stubGlobal("Temporal", undefined);
      const { fetcher } = respondWithJson(group);
      const result = await loadItinerary("/a.json", { baseUrl, fetch: fetcher });
      expect(result).toMatchObject({ type: "error", reason: "convert" });
      const messages = result.type === "error" ? result.messages : [];
      expect(messages[0]).toMatch(/^このブラウザは Temporal に対応していません/);
    });

    test("検査の誤りがある旅程は schema を返す", async () => {
      vi.stubGlobal("Temporal", undefined);
      const { fetcher } = respondWithJson({ ...group, entries: [] });
      const result = await loadItinerary("/a.json", { baseUrl, fetch: fetcher });
      expect(result).toMatchObject({ type: "error", reason: "schema" });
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
    expect(messages.some((message) => message.startsWith("title: "))).toBe(true);
    expect(messages.some((message) => message.startsWith("entries[1].uid: "))).toBe(true);
  });
});

describe("checkItinerary", () => {
  test("通る旅程は ok を返す", () => {
    const result = checkItinerary(group);
    expect(result.type).toBe("ok");
    if (result.type === "ok") {
      expect(result.group.title).toBe("山登り");
      expect(result.items).toHaveLength(2);
    }
  });

  test("検査の誤りは schema を返す", () => {
    const result = checkItinerary({ ...group, entries: [] });
    expect(result).toEqual({
      type: "error",
      reason: "schema",
      messages: ["entries: Must not be empty."],
    });
  });

  test("timeZone が Factory で duration のある Event は convert を返す", () => {
    const result = checkItinerary({ ...group, entries: [{ ...stay, timeZone: "Factory" }] });
    expect(result).toMatchObject({ type: "error", reason: "convert" });
  });
});
