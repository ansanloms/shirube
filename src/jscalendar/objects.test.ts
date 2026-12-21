import * as v from "valibot";
import { expect, test } from "vitest";
import { LinkSchema, LocationSchema, RelationSchema } from "./objects.ts";

const label = (value: unknown): string => {
  const text = JSON.stringify(value) ?? String(value);
  return text.length > 60 ? `${text.slice(0, 30)}... (${text.length} 文字)` : text;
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

// draft 1.5.11
defineCases(
  "LinkSchema",
  LinkSchema,
  [
    { href: "https://example.com/a.png" },
    { "@type": "Link", href: "https://example.com/a.png" },
    { href: "data:text/plain;base64,SGVsbG8=" },
    { href: "tel:+1-555-555-5555" },
    { href: "a:" },
    { href: "A1+-.:x" },
    { href: "https://example.com/", contentType: "image/png", size: 0, title: "地図" },
    { href: "https://example.com/", size: 2 ** 53 - 1 },
    { href: "https://example.com/", rel: "enclosure" },
    { href: "https://example.com/", rel: "icon", display: {} },
    { href: "https://example.com/", rel: "icon", display: { badge: true, "example.com:x": true } },
    { href: "https://example.com/", "example.com:foo": 1 },
    { href: "https://example.com/", cid: "x" },
  ],
  [
    {},
    { "@type": "Link" },
    { "@type": "Relation", href: "https://example.com/" },
    { "@type": "link", href: "https://example.com/" },
    { href: 1 },
    { href: "" },
    { href: "example.com/a" },
    { href: "1a:b" },
    { href: "-a:b" },
    { href: "a_b:c" },
    { href: " https://example.com/" },
    { href: "https//example.com/" },
    { href: "https://example.com/", contentType: 1 },
    { href: "https://example.com/", size: -1 },
    { href: "https://example.com/", size: 1.5 },
    { href: "https://example.com/", size: 2 ** 53 },
    { href: "https://example.com/", size: "1" },
    { href: "https://example.com/", rel: 1 },
    { href: "https://example.com/", title: 1 },
    { href: "https://example.com/", display: { badge: true } },
    { href: "https://example.com/", rel: "enclosure", display: { badge: true } },
    { href: "https://example.com/", rel: "icon", display: { badge: false } },
    { href: "https://example.com/", rel: "icon", display: { badge: 1 } },
    { href: "https://example.com/", rel: "icon", display: [] },
    { href: "https://example.com/", rel: "icon", display: "badge" },
    { href: "https://example.com/", rel: "icon", display: { constructor: 1 } },
    null,
    "https://example.com/",
    [],
    [1],
    ["x"],
    Object.assign([], { href: "a:b" }),
  ],
);

// draft 1.5.10・5.8
defineCases(
  "RelationSchema",
  RelationSchema,
  [
    {},
    { "@type": "Relation" },
    { relation: {} },
    { relation: { next: true } },
    { relation: { first: true } },
    { relation: { first: true, parent: true, "example.com:x": true } },
    { "@type": "Relation", relation: { child: true }, "example.com:foo": 1 },
  ],
  [
    { "@type": "Link" },
    { "@type": "relation" },
    { relation: { next: false } },
    { relation: { next: "true" } },
    { relation: { next: 1 } },
    { relation: [] },
    { relation: [true] },
    { relation: "next" },
    { relation: null },
    { relation: { constructor: 1 } },
    JSON.parse('{"relation": {"__proto__": 1}}'),
    null,
    "Relation",
    [],
    [1],
    ["x"],
  ],
);

test("RelationSchema: relation の __proto__ と constructor は値を検査する", () => {
  const accepted = JSON.parse('{"relation": {"__proto__": true, "constructor": true}}');
  expect(v.safeParse(RelationSchema, accepted).success).toBe(true);
  const rejected = JSON.parse('{"relation": {"constructor": false}}');
  expect(v.safeParse(RelationSchema, rejected).success).toBe(false);
});

const link = { href: "https://example.com/a.png" };

// draft 3.2.5
defineCases(
  "LocationSchema",
  LocationSchema,
  [
    // draft 5.4
    { name: "Frankfurt Airport (FRA)" },
    { name: "Narita International Airport (NRT)" },
    // draft 5.6
    { name: "The Music Bowl, Central Park, New York", coordinates: "geo:40.7829,-73.9654" },
    {
      name: "BAZ Parking, 9 West 57th Street, New York",
      coordinates: "geo:40.7637,-73.9748",
      locationTypes: { parking: true },
    },
    // draft 5.7
    { name: "Math Lab I, Department of Mathematics" },
    { name: "Big Auditorium, Other Road" },
    // draft 5.8
    { name: "Room 101" },
    { name: "Room 202" },
    // draft 3.2.5
    { "@type": "Location", name: "x" },
    { name: "" },
    { coordinates: "geo:1,2" },
    { locationTypes: {} },
    { locationTypes: { restaurant: true, cafe: true } },
    { name: "x", links: { a: link } },
    { name: "x", links: { a: { "@type": "Link", ...link } } },
    { links: { a: link, b: link } },
    { name: "x", links: { constructor: link } },
    // 未知のプロパティとベンダー拡張は 1 つ以上のプロパティに数える
    { "example.com:foo": 1 },
    { "@type": "Location", "example.com:foo": 1 },
    { name: "x", timeZone: "Asia/Tokyo", description: "y", relativeTo: "start" },
    { "@type": "Location", constructor: 1 },
    { constructor: 1 },
    { "@type": "Location", prototype: 1 },
    JSON.parse('{"__proto__":{"a":1}}'),
  ],
  [
    {},
    { "@type": "Location" },
    { "@type": "location", name: "x" },
    { "@type": "Link", name: "x" },
    { name: 1 },
    { name: null },
    { coordinates: 1 },
    { coordinates: "35.0,139.0" },
    { coordinates: "geo:91,0" },
    { locationTypes: { notatype: true } },
    { locationTypes: { Parking: true } },
    { locationTypes: { parking: false } },
    { locationTypes: { parking: 1 } },
    { locationTypes: [] },
    { locationTypes: ["parking"] },
    { locationTypes: { constructor: true } },
    { locationTypes: { parking: true, notatype: true } },
    { links: {} },
    { name: "x", links: {} },
    { links: [] },
    { links: [link] },
    { links: { a: {} } },
    { links: { a: { href: "no-scheme" } } },
    { links: { a: 1 } },
    { links: { "a b": link } },
    { links: { "": link } },
    { links: { constructor: 1 } },
    { links: JSON.parse('{"__proto__": {}}') },
    { links: null },
    null,
    "Location",
    [],
    [1],
    ["x"],
  ],
);

test("LocationSchema: links の constructor は値が Link なら通し、__proto__ も値を検査する", () => {
  const accepted = JSON.parse(
    `{"links": {"constructor": ${JSON.stringify(link)}, "__proto__": ${JSON.stringify(link)}}}`,
  );
  expect(v.safeParse(LocationSchema, accepted).success).toBe(true);
  const rejected = JSON.parse('{"links": {"a": ' + JSON.stringify(link) + ', "constructor": 1}}');
  expect(v.safeParse(LocationSchema, rejected).success).toBe(false);
});

test("LocationSchema: locationTypes の Token は registry の値で、__proto__ は通さない", () => {
  const rejected = JSON.parse('{"locationTypes": {"__proto__": true}}');
  expect(v.safeParse(LocationSchema, rejected).success).toBe(false);
});

test("looseObject: 未知のプロパティとベンダー拡張が出力に残る", () => {
  const link = { href: "https://example.com/", "example.com:foo": 1, cid: "x" };
  expect(v.safeParse(LinkSchema, link).output).toEqual(link);

  const relation = { relation: { next: true }, "example.com:foo": { a: 1 } };
  expect(v.safeParse(RelationSchema, relation).output).toEqual(relation);

  const location = {
    name: "x",
    "example.com:foo": [1, 2],
    timeZone: "Asia/Tokyo",
    links: { a: { href: "https://example.com/", "example.com:bar": true } },
  };
  expect(v.safeParse(LocationSchema, location).output).toEqual(location);
  expect(v.safeParse(LocationSchema, { "example.com:foo": 1 }).output).toEqual({
    "example.com:foo": 1,
  });
});

const paths = (schema: v.GenericSchema, input: unknown): (string | number)[][] =>
  (v.safeParse(schema, input).issues ?? []).map((issue) =>
    (issue.path ?? []).map((item) => item.key as string | number),
  );

test("LocationSchema: locationTypes の不正な値は locationTypes と foo を指す", () => {
  const issues = v.safeParse(LocationSchema, { name: "x", locationTypes: { foo: true } }).issues;
  expect(issues?.map((issue) => v.getDotPath(issue))).toContain("locationTypes.foo");
  expect(paths(LocationSchema, { name: "x", locationTypes: { foo: true } })).toContainEqual([
    "locationTypes",
    "foo",
  ]);
});

test("LocationSchema: links の不正な値は links・a・href を指す", () => {
  const input = { links: { a: { href: "" } } };
  const issues = v.safeParse(LocationSchema, input).issues;
  expect(issues?.map((issue) => v.getDotPath(issue))).toContain("links.a.href");
  expect(paths(LocationSchema, input)).toContainEqual(["links", "a", "href"]);
});

test("LocationSchema: links の Id でないキーはそのキーを指す", () => {
  const input = { "a b": { href: "a:b" } };
  expect(paths(LocationSchema, { links: input })).toContainEqual(["links", "a b"]);
});
