import * as v from "valibot";
import { expect, expectTypeOf, test } from "vitest";
import type { GroupEntryEvent } from "./event.ts";
import { type Group, GroupSchema } from "./group.ts";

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

const paths = (
  schema: v.GenericSchema,
  value: unknown,
): (string | undefined)[] =>
  (v.safeParse(schema, value).issues ?? []).map(
    (issue) => v.getDotPath(issue) ?? undefined,
  );

// draft 5.2 の entries の中の Event
const entry = {
  "@type": "Event",
  uid: "a8df6573-0474-496d-8496-033ad45d7fea",
  updated: "2020-01-02T18:23:04Z",
  title: "Some event",
  start: "2020-01-15T13:00:00",
  timeZone: "America/New_York",
  duration: "PT1H",
};

// draft 5.2
const example = {
  "@type": "Group",
  version: "2.0",
  uid: "bf0ac22b-4989-4caf-9ebd-54301b4ee51a",
  updated: "2020-01-15T18:00:00Z",
  title: "A simple group",
  entries: [entry],
};

const minimal = { "@type": "Group", version: "2.0", entries: [] };
const withEntries = (...entries: unknown[]) => ({ ...minimal, entries });
const without = (key: string): Record<string, unknown> => {
  const copy: Record<string, unknown> = { ...example };
  delete copy[key];
  return copy;
};
const link = { href: "https://example.com/a.png" };

defineCases(
  "GroupSchema",
  GroupSchema,
  [
    example,
    minimal,
    { ...minimal, uid: undefined, updated: undefined },
    { ...minimal, created: "2020-01-02T18:23:04Z" },
    {
      ...minimal,
      title: "t",
      description: "d",
      descriptionContentType: "text/plain",
    },
    { ...minimal, links: { a: link } },
    { ...minimal, keywords: { a: true }, categories: { b: true } },
    { ...minimal, prodId: 1, locale: 1, color: 1, source: 1 },
    { ...minimal, start: 1, locations: 1 },
    withEntries(entry, { ...entry, uid: "b" }),
    withEntries({ "@type": "Task", uid: 1 }),
    withEntries({ "@type": "Group", version: "1.0", entries: 1 }),
    withEntries({ "@type": "example.com:Foo", a: null }),
    withEntries({ "@type": "Event2" }),
  ],
  [
    without("@type"),
    without("version"),
    without("entries"),
    { ...example, "@type": "Event" },
    { ...example, version: "1.0" },
    { ...example, version: 2 },
    { ...example, uid: 1 },
    { ...example, updated: "2020-01-15T18:00:00" },
    { ...example, created: "x" },
    { ...example, title: 1 },
    { ...example, description: 1 },
    { ...example, descriptionContentType: 1 },
    { ...example, links: { a: { href: 1 } } },
    { ...example, keywords: { a: false } },
    { ...example, categories: { a: 1 } },
    { ...example, entries: null },
    { ...example, entries: {} },
    { ...example, entries: "x" },
    null,
    "x",
    1,
    [example],
    [],
  ],
);

defineCases(
  "GroupSchema の entries の要素",
  GroupSchema,
  [
    withEntries({ "@type": "Task" }),
    withEntries({ "@type": "Group" }),
    withEntries({ "@type": "Location", name: 1 }),
    withEntries({ "@type": "example.com:Foo", "example.com:bar": 1 }),
    withEntries({ "@type": "Event2", uid: 1 }),
  ],
  [
    withEntries({ ...entry, version: "2.0" }),
    withEntries({ ...entry, version: undefined }),
    withEntries({ ...entry, uid: undefined }),
    withEntries({ ...entry, updated: undefined }),
    withEntries({ "@type": "Event" }),
    withEntries({ ...entry, locations: { a: { name: 1 } } }),
    withEntries({ uid: "a" }),
    withEntries({ "@type": 1 }),
    withEntries({ "@type": null }),
    withEntries({ "@type": ["Event"] }),
    withEntries(null),
    withEntries("Event"),
    withEntries(1),
    withEntries([]),
    withEntries([entry]),
    withEntries(entry, null),
  ],
);

test("GroupSchema: draft 5.2 の例は出力にそのまま残る", () => {
  expect(v.parse(GroupSchema, example)).toEqual(example);
});

test("GroupSchema: Event でない要素と検査しないプロパティ、ベンダー拡張が出力に残る", () => {
  const input = {
    ...minimal,
    prodId: 1,
    locale: 2,
    color: 3,
    source: 4,
    start: 5,
    "example.com:foo": { a: 1 },
    entries: [
      { "@type": "Task", uid: 1, due: "x" },
      { "@type": "Group", entries: 1 },
      { "@type": "example.com:Foo", "example.com:bar": [1] },
      { ...entry, "example.com:foo": 1 },
    ],
  };
  expect(v.parse(GroupSchema, input)).toEqual(input);
});

test("GroupSchema: Event の要素の issue の path は entries・添字・プロパティ名を指す", () => {
  expect(
    paths(GroupSchema, withEntries(entry, { ...entry, version: "2.0" })),
  ).toEqual(["entries.1.version"]);
  expect(
    paths(
      GroupSchema,
      withEntries({ ...entry, locations: { a: { name: 1 } } }),
    ),
  ).toEqual(["entries.0.locations.a.name"]);
  expect(paths(GroupSchema, withEntries({ ...entry, uid: undefined }))).toEqual(
    ["entries.0.uid"],
  );
});

test("GroupSchema: Event の要素の issue は GroupEntryEventSchema の issue のメッセージを保つ", () => {
  const issues = v.safeParse(
    GroupSchema,
    withEntries(entry, { ...entry, version: "2.0" }),
  ).issues;
  expect(issues?.map((issue) => issue.message)).toEqual([
    'Must not set "version" in an entry of a Group.',
  ]);
});

test("GroupSchema: Event でない要素の issue の path は entries と添字、@type を指す", () => {
  expect(paths(GroupSchema, withEntries(entry, {}))).toEqual([
    "entries.1.@type",
  ]);
  expect(paths(GroupSchema, withEntries({ "@type": 1 }))).toEqual([
    "entries.0.@type",
  ]);
  expect(paths(GroupSchema, withEntries(entry, null))).toEqual(["entries.1"]);
  expect(paths(GroupSchema, withEntries("x"))).toEqual(["entries.0"]);
});

test("Group の型は looseObject の定義どおりになる", () => {
  expectTypeOf<Group["version"]>().toEqualTypeOf<"2.0">();
  expectTypeOf<Group["uid"]>().toEqualTypeOf<string | undefined>();
  expectTypeOf<Group["entries"][number]>().not.toBeAny();
  expectTypeOf<GroupEntryEvent>().toExtend<Group["entries"][number]>();
});
