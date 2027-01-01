import * as v from "valibot";
import { expect, expectTypeOf, test } from "vitest";
import { type ItineraryEvent, ItineraryEventSchema } from "./event.ts";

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

const base = {
  "@type": "Event",
  uid: "7c1b2a40-5e0d-4f6a-9b3c-1d2e3f4a5b6c",
  updated: "2024-05-01T00:00:00Z",
  title: "山頂",
  timeZone: "Asia/Tokyo",
};

const stay = {
  ...base,
  start: "2024-05-03T10:00:00",
  duration: "PT1H",
  keywords: { stay: true },
  locations: { a: { name: "山頂" } },
  mainLocationId: "a",
};
const move = {
  ...base,
  start: "2024-05-03T08:00:00",
  duration: "PT2H",
  keywords: { move: true },
};
const checkpoint = {
  ...base,
  start: "2024-05-03T09:00:00",
  keywords: { checkpoint: true },
};
const dateOnly = {
  ...base,
  showWithoutTime: true,
  start: "2024-05-03T00:00:00",
  duration: "P1D",
  keywords: { day: true },
};
const task = { ...dateOnly, keywords: { task: true } };
const cutoff = { time: "17:30", action: "Close the gate" };

const withoutKey = (
  value: Record<string, unknown>,
  key: string,
): Record<string, unknown> => {
  const copy = { ...value };
  delete copy[key];
  return copy;
};

defineCases(
  "ItineraryEventSchema",
  ItineraryEventSchema,
  [
    stay,
    move,
    checkpoint,
    dateOnly,
    { ...dateOnly, duration: "P2D" },
    { ...dateOnly, duration: "P1W" },
    { ...dateOnly, duration: "P01D" },
    task,
    { ...checkpoint, keywords: { task: true } },
    { ...checkpoint, "ansanloms.org:cutoff": cutoff },
    { ...checkpoint, "ansanloms.org:deadline": "08:00" },
    { ...checkpoint, "ansanloms.org:deadline": "00:00" },
    { ...checkpoint, "ansanloms.org:deadline": "23:59" },
    { ...checkpoint, "ansanloms.org:proposed": "Station A" },
    { ...checkpoint, "ansanloms.org:cutoff": undefined },
    {
      ...stay,
      keywords: {
        stay: true,
        latest: true,
        hike: true,
        unverified: true,
        spare: true,
      },
    },
    { ...stay, "example.com:foo": 1, recurrenceRule: { frequency: "daily" } },
    { ...checkpoint, showWithoutTime: false },
    { ...checkpoint, start: "2024-05-03T00:00:00" },
    { ...move, showWithoutTime: false },
    { ...checkpoint, method: "publish" },
  ],
  [
    withoutKey(stay, "updated"),
    withoutKey(stay, "@type"),
    { ...stay, version: "2.0" },
    { ...stay, mainLocationId: "b" },
    { ...stay, uid: "" },
    withoutKey(stay, "uid"),
    { ...stay, uid: 1 },
    { ...stay, title: "" },
    withoutKey(stay, "title"),
    { ...stay, title: 1 },
    withoutKey(stay, "start"),
    { ...withoutKey(stay, "start"), method: "publish" },
    withoutKey(stay, "timeZone"),
    withoutKey(stay, "keywords"),
    { ...stay, keywords: {} },
    { ...stay, keywords: { latest: true } },
    { ...stay, keywords: { stay: true, move: true } },
    { ...stay, keywords: { stay: true, move: true, day: true } },
    { ...stay, keywords: { stay: false } },
    { ...dateOnly, start: "2024-05-03T09:00:00" },
    withoutKey(dateOnly, "duration"),
    { ...dateOnly, duration: "PT24H" },
    { ...dateOnly, duration: "P0D" },
    { ...dateOnly, duration: "P1DT1H" },
    { ...dateOnly, duration: "P1W2D" },
    { ...dateOnly, keywords: { stay: true } },
    { ...dateOnly, keywords: { move: true } },
    { ...dateOnly, keywords: { checkpoint: true } },
    { ...checkpoint, keywords: { day: true } },
    { ...checkpoint, keywords: { day: true }, showWithoutTime: false },
    { ...task, duration: "P2D" },
    { ...task, duration: "P1W" },
    withoutKey(move, "duration"),
    {
      ...move,
      showWithoutTime: true,
      start: "2024-05-03T00:00:00",
      duration: "P1D",
    },
    { ...dateOnly, "ansanloms.org:cutoff": cutoff },
    { ...dateOnly, "ansanloms.org:deadline": "08:00" },
    { ...checkpoint, "ansanloms.org:cutoff": { time: "24:00", action: "x" } },
    { ...checkpoint, "ansanloms.org:cutoff": { time: "9:00", action: "x" } },
    { ...checkpoint, "ansanloms.org:cutoff": { time: "17:30", action: null } },
    { ...checkpoint, "ansanloms.org:cutoff": { time: "17:30" } },
    { ...checkpoint, "ansanloms.org:cutoff": { action: "x" } },
    { ...checkpoint, "ansanloms.org:cutoff": "17:30" },
    { ...checkpoint, "ansanloms.org:deadline": "25:00" },
    { ...checkpoint, "ansanloms.org:deadline": "8:00" },
    { ...checkpoint, "ansanloms.org:deadline": 800 },
    { ...checkpoint, "ansanloms.org:proposed": 1 },
    [stay],
    null,
  ],
);

test("ItineraryEventSchema: 検査しないプロパティとベンダー拡張は出力に残る", () => {
  const input = {
    ...stay,
    "ansanloms.org:cutoff": { ...cutoff, note: 1 },
    recurrenceRule: { frequency: "daily" },
    "example.com:foo": 1,
  };
  const result = v.safeParse(ItineraryEventSchema, input);
  expect(result.success).toBe(true);
  expect(result.output).toEqual(input);
});

const keys = (
  schema: v.GenericSchema,
  value: unknown,
): (readonly (string | number)[])[] =>
  (v.safeParse(schema, value).issues ?? []).map((issue) =>
    (issue.path ?? []).map((item) => item.key as string | number),
  );

test("ItineraryEventSchema: プロパティ同士の検査の issue の path は対象のプロパティを指す", () => {
  const dateOnlyTime = { ...dateOnly, start: "2024-05-03T09:00:00" };
  expect(keys(ItineraryEventSchema, dateOnlyTime)).toEqual([["start"]]);
  expect(keys(ItineraryEventSchema, withoutKey(dateOnly, "duration"))).toEqual([
    ["duration"],
  ]);
  expect(
    keys(ItineraryEventSchema, { ...dateOnly, keywords: { stay: true } }),
  ).toEqual([["keywords"]]);
  expect(
    keys(ItineraryEventSchema, { ...checkpoint, keywords: { day: true } }),
  ).toEqual([["keywords"]]);
  expect(keys(ItineraryEventSchema, { ...task, duration: "P2D" })).toEqual([
    ["keywords"],
  ]);
  expect(keys(ItineraryEventSchema, withoutKey(move, "duration"))).toEqual([
    ["keywords"],
  ]);
  expect(
    keys(ItineraryEventSchema, { ...dateOnly, "ansanloms.org:cutoff": cutoff }),
  ).toEqual([["ansanloms.org:cutoff"]]);
  expect(
    keys(ItineraryEventSchema, {
      ...dateOnly,
      "ansanloms.org:deadline": "08:00",
    }),
  ).toEqual([["ansanloms.org:deadline"]]);
});

test("ItineraryEventSchema: 種別が 1 つに決まらない Event は keywords の issue だけが出る", () => {
  expect(keys(ItineraryEventSchema, { ...dateOnly, keywords: {} })).toEqual([
    ["keywords"],
  ]);
  expect(
    keys(ItineraryEventSchema, {
      ...dateOnly,
      keywords: { stay: true, move: true },
    }),
  ).toEqual([["keywords"]]);
});

test("ItineraryEventSchema: 旅程側の値の issue の path は値の中を指す", () => {
  expect(
    keys(ItineraryEventSchema, {
      ...checkpoint,
      "ansanloms.org:cutoff": { time: "24:00", action: "x" },
    }),
  ).toEqual([["ansanloms.org:cutoff", "time"]]);
  expect(
    keys(ItineraryEventSchema, {
      ...checkpoint,
      "ansanloms.org:cutoff": { time: "17:30" },
    }),
  ).toEqual([["ansanloms.org:cutoff", "action"]]);
});

test("ItineraryEventSchema: JSCalendar 側の誤りと旅程側の誤りが 1 回の検査で両方出る", () => {
  expect(
    keys(ItineraryEventSchema, {
      ...withoutKey(stay, "updated"),
      keywords: {},
    }),
  ).toEqual(expect.arrayContaining([["updated"], ["keywords"]]));
  expect(
    keys(ItineraryEventSchema, {
      ...dateOnly,
      title: 1,
      start: "2024-05-03T09:00:00",
    }),
  ).toEqual(expect.arrayContaining([["title"], ["start"]]));
});

test("ItineraryEventSchema: JSCalendar 側が検査するプロパティの誤りの issue は 1 件だけ出る", () => {
  expect(keys(ItineraryEventSchema, { ...stay, title: 1 })).toEqual([
    ["title"],
  ]);
  expect(keys(ItineraryEventSchema, { ...stay, uid: 1 })).toEqual([["uid"]]);
  expect(keys(ItineraryEventSchema, { ...stay, start: 1 })).toEqual([
    ["start"],
  ]);
  expect(keys(ItineraryEventSchema, { ...stay, timeZone: 1 })).toEqual([
    ["timeZone"],
  ]);
  expect(keys(ItineraryEventSchema, withoutKey(stay, "uid"))).toEqual([
    ["uid"],
  ]);
  expect(keys(ItineraryEventSchema, [stay])).toEqual([[]]);
  expect(keys(ItineraryEventSchema, null)).toEqual([[]]);
});

const messages = (value: unknown): string[] =>
  (v.safeParse(ItineraryEventSchema, value).issues ?? []).map(
    (issue) =>
      `${(issue.path ?? []).map((item) => String(item.key)).join(".")}: ${issue.message}`,
  );

test.each(["uid", "updated"])(
  "ItineraryEventSchema: %s が無ければ Must be set. が 1 件だけ出る",
  (key) => {
    expect(messages(withoutKey(stay, key))).toEqual([`${key}: Must be set.`]);
  },
);

test("ItineraryEventSchema: uid と updated の値の誤りのメッセージは変わらない", () => {
  expect(messages({ ...stay, uid: 1 })).toEqual([
    "uid: Invalid type: Expected string but received 1",
  ]);
  expect(messages({ ...stay, uid: "" })).toEqual(["uid: Must not be empty."]);
  expect(messages({ ...stay, updated: "2024-05-01T00:00:00" })).toEqual([
    "updated: Must be in the format YYYY-MM-DDTHH:MM:SSZ.",
    "updated: Must be an existing date and time.",
  ]);
});

test("ItineraryEventSchema: mainLocationId が無ければ先頭の Location に name が要る", () => {
  const unnamed = { coordinates: "geo:35.6,139.0" };
  const named = { name: "山頂" };
  const input = { ...checkpoint, locations: { a: unnamed, b: named } };
  expect(messages(input)).toEqual([
    'locations: The first Location must have "name" when "mainLocationId" is absent.',
  ]);
  expect(messages({ ...checkpoint, locations: {} })).toEqual([]);
  expect(
    messages({ ...checkpoint, locations: { a: named, b: unnamed } }),
  ).toEqual([]);
  expect(messages({ ...input, mainLocationId: "a" })).toEqual([
    'mainLocationId: Must match a key in "locations" whose Location has "name".',
  ]);
});

test.each([null, 1, "x"])(
  "ItineraryEventSchema: 先頭の Location が %s なら型の issue だけが出る",
  (value) => {
    expect(messages({ ...checkpoint, locations: { a: value } })).toEqual([
      "locations.a: Must be an object.",
    ]);
  },
);

test("ItineraryEventSchema: 整数として読めるキーの Location が先頭になる", () => {
  const unnamed = { coordinates: "geo:35.6,139.0" };
  const named = { name: "山頂" };
  expect(
    messages({ ...checkpoint, locations: { start: named, "1": unnamed } }),
  ).toEqual([
    'locations: The first Location must have "name" when "mainLocationId" is absent.',
  ]);
  expect(
    messages({ ...checkpoint, locations: { "1": named, start: unnamed } }),
  ).toEqual([]);
});

test("ItineraryEvent の型は必須のプロパティを undefined なしの型にする", () => {
  expectTypeOf<ItineraryEvent["timeZone"]>().toEqualTypeOf<string>();
  expectTypeOf<ItineraryEvent["title"]>().toEqualTypeOf<string>();
  expectTypeOf<ItineraryEvent["start"]>().toEqualTypeOf<string>();
  expectTypeOf<ItineraryEvent["keywords"]>().toEqualTypeOf<
    Record<string, true>
  >();
  expectTypeOf<ItineraryEvent["ansanloms.org:cutoff"]>().toEqualTypeOf<
    { time: string; action: string } | undefined
  >();
  expectTypeOf<ItineraryEvent["ansanloms.org:deadline"]>().toEqualTypeOf<
    string | undefined
  >();
  expectTypeOf<ItineraryEvent["ansanloms.org:proposed"]>().toEqualTypeOf<
    string | undefined
  >();
  expectTypeOf<ItineraryEvent["uid"]>().toEqualTypeOf<string>();
  expectTypeOf<ItineraryEvent["updated"]>().toEqualTypeOf<string>();
  expectTypeOf<ItineraryEvent["duration"]>().toEqualTypeOf<
    string | undefined
  >();
});
