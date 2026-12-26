import * as v from "valibot";
import { expect, expectTypeOf, test } from "vitest";
import type { ItineraryEvent } from "./event.ts";
import { type ItineraryGroup, ItineraryGroupSchema } from "./group.ts";

const label = (value: unknown): string => {
  const text = JSON.stringify(value) ?? String(value);
  return text.length > 60
    ? `${text.slice(0, 30)}... (${text.length} 文字)`
    : text;
};

const defineCases = (
  name: string,
  schema: v.GenericSchema,
  accepted: readonly unknown[],
  rejected: readonly unknown[],
): void => {
  for (const value of accepted) {
    test(`${name}: ${label(value)} を通す`, () => {
      expect(v.safeParse(schema, value).success).toBe(true);
    });
  }
  for (const value of rejected) {
    test(`${name}: ${label(value)} を通さない`, () => {
      expect(v.safeParse(schema, value).success).toBe(false);
    });
  }
};

const issuesOf = (
  value: unknown,
): { path: string | undefined; message: string }[] =>
  (v.safeParse(ItineraryGroupSchema, value).issues ?? []).map((issue) => ({
    path: v.getDotPath(issue) ?? undefined,
    message: issue.message,
  }));

const keysOf = (value: unknown): (string | number)[][] =>
  (v.safeParse(ItineraryGroupSchema, value).issues ?? []).map((issue) =>
    (issue.path ?? []).map((item) => item.key as string | number),
  );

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
const dateOnly = {
  ...checkpoint,
  uid: "3b4c5d6e-7f80-4a91-b2c3-d4e5f6a7b8c9",
  title: "登山の日",
  showWithoutTime: true,
  start: "2024-05-03T00:00:00",
  duration: "P1D",
  keywords: { day: true },
};

const group = {
  "@type": "Group",
  version: "2.0",
  uid: "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
  updated: "2024-05-01T00:00:00Z",
  title: "山登り",
  entries: [checkpoint],
};

const withoutKey = (
  value: Record<string, unknown>,
  key: string,
): Record<string, unknown> => {
  const copy = { ...value };
  delete copy[key];
  return copy;
};

defineCases(
  "ItineraryGroupSchema",
  ItineraryGroupSchema,
  [
    group,
    { ...group, entries: [dateOnly, checkpoint, stay] },
    { ...group, keywords: { tentative: true } },
    withoutKey(group, "updated"),
    {
      ...group,
      created: "2024-04-01T00:00:00Z",
      description: "春の山行",
      "ansanloms.org:memo": 1,
    },
    { ...group, "example.com:extra": { a: 1 }, other: [1, 2] },
  ],
  [
    withoutKey(group, "uid"),
    { ...group, uid: "" },
    { ...group, uid: 1 },
    withoutKey(group, "title"),
    { ...group, title: "" },
    { ...group, title: null },
    withoutKey(group, "version"),
    { ...group, version: "1.0" },
    { ...group, "@type": "Event" },
    withoutKey(group, "@type"),
    withoutKey(group, "entries"),
    { ...group, entries: [] },
    { ...group, entries: "a" },
    { ...group, entries: { 0: checkpoint } },
    { ...group, entries: [{ ...checkpoint, "@type": "Task" }] },
    { ...group, entries: [withoutKey(checkpoint, "keywords")] },
    { ...group, entries: [{ ...checkpoint, keywords: {} }] },
    { ...group, entries: [checkpoint, checkpoint] },
    { ...group, entries: [checkpoint, { ...stay, timeZone: "Asia/Seoul" }] },
    { ...group, entries: [checkpoint, null] },
    [group],
    null,
  ],
);

test("uid が重複する Event: 2 件目以降に 1 件ずつ issue を出す", () => {
  const value = {
    ...group,
    entries: [checkpoint, stay, checkpoint, dateOnly, checkpoint],
  };
  expect(keysOf(value)).toEqual([
    ["entries", 2, "uid"],
    ["entries", 4, "uid"],
  ]);
  expect(issuesOf(value).map((issue) => issue.path)).toEqual([
    "entries.2.uid",
    "entries.4.uid",
  ]);
});

test("uid が 3 件重複する Event: 2 件目と 3 件目に issue を出す", () => {
  const value = { ...group, entries: [checkpoint, checkpoint, checkpoint] };
  expect(keysOf(value)).toEqual([
    ["entries", 1, "uid"],
    ["entries", 2, "uid"],
  ]);
});

test("timeZone が異なる Event: 異なる Event それぞれに issue を出す", () => {
  const value = {
    ...group,
    entries: [
      checkpoint,
      { ...stay, timeZone: "Asia/Seoul" },
      dateOnly,
      { ...checkpoint, uid: "x", timeZone: "UTC" },
    ],
  };
  expect(keysOf(value)).toEqual([
    ["entries", 1, "timeZone"],
    ["entries", 3, "timeZone"],
  ]);
});

test("entries[0] の timeZone が文字列でない: timeZone の一致の issue を出さない", () => {
  const value = { ...group, entries: [{ ...checkpoint, timeZone: 1 }, stay] };
  expect(issuesOf(value).map((issue) => issue.path)).not.toContain(
    "entries.1.timeZone",
  );
  expect(issuesOf(value)).not.toHaveLength(0);
});

test("Event の誤り: 1 つにつき issue が 1 件", () => {
  const value = { ...group, entries: [withoutKey(checkpoint, "keywords")] };
  expect(issuesOf(value)).toEqual([
    { path: "entries.0.keywords", message: "Must be set." },
  ]);
});

test("Event の誤りとまたぐ検査の誤りが両方ある入力: 両方の issue を出す", () => {
  const value = {
    ...group,
    entries: [
      checkpoint,
      withoutKey(
        { ...stay, uid: checkpoint.uid, timeZone: "Asia/Seoul" },
        "keywords",
      ),
    ],
  };
  expect(issuesOf(value).map((issue) => issue.path)).toEqual([
    "entries.1.keywords",
    "entries.1.uid",
    "entries.1.timeZone",
  ]);
});

test("uid・title の欠落: Must be set. の issue が 1 件", () => {
  expect(issuesOf(withoutKey(group, "uid"))).toEqual([
    { path: "uid", message: "Must be set." },
  ]);
  expect(issuesOf(withoutKey(group, "title"))).toEqual([
    { path: "title", message: "Must be set." },
  ]);
});

test("uid・title が空文字: Must not be empty. の issue が 1 件", () => {
  expect(issuesOf({ ...group, uid: "" })).toEqual([
    { path: "uid", message: "Must not be empty." },
  ]);
  expect(issuesOf({ ...group, title: "" })).toEqual([
    { path: "title", message: "Must not be empty." },
  ]);
});

test("uid が文字列でない: issue が 1 件", () => {
  expect(issuesOf({ ...group, uid: 1 }).map((issue) => issue.path)).toEqual([
    "uid",
  ]);
});

test("entries: 欠落・配列でない値・空配列は issue が 1 件", () => {
  expect(
    issuesOf(withoutKey(group, "entries")).map((issue) => issue.path),
  ).toEqual(["entries"]);
  expect(
    issuesOf({ ...group, entries: "a" }).map((issue) => issue.path),
  ).toEqual(["entries"]);
  expect(issuesOf({ ...group, entries: [] })).toEqual([
    { path: "entries", message: "Must not be empty." },
  ]);
});

test("entries に @type が Task の要素: issue が 1 件", () => {
  const value = { ...group, entries: [{ ...checkpoint, "@type": "Task" }] };
  expect(issuesOf(value)).toHaveLength(1);
  expect(issuesOf(value)[0]?.path).toBe("entries.0.@type");
});

test("型: ItineraryGroup", () => {
  expectTypeOf<ItineraryGroup["entries"]>().toEqualTypeOf<ItineraryEvent[]>();
  expectTypeOf<ItineraryGroup["uid"]>().toEqualTypeOf<string>();
  expectTypeOf<ItineraryGroup["title"]>().toEqualTypeOf<string>();
  expectTypeOf<ItineraryGroup["version"]>().toEqualTypeOf<"2.0">();
  expectTypeOf<ItineraryGroup["keywords"]>().toEqualTypeOf<
    Record<string, true> | undefined
  >();
  expectTypeOf<ItineraryGroup["updated"]>().toEqualTypeOf<string | undefined>();
  expectTypeOf<ItineraryGroup["created"]>().toEqualTypeOf<string | undefined>();
});
