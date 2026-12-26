import * as v from "valibot";
import { expect, test } from "vitest";
import { RelationSchema } from "./relation.ts";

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
  const accepted = JSON.parse(
    '{"relation": {"__proto__": true, "constructor": true}}',
  );
  expect(v.safeParse(RelationSchema, accepted).success).toBe(true);
  const rejected = JSON.parse('{"relation": {"constructor": false}}');
  expect(v.safeParse(RelationSchema, rejected).success).toBe(false);
});

test("looseObject: 未知のプロパティとベンダー拡張が出力に残る", () => {
  const relation = { relation: { next: true }, "example.com:foo": { a: 1 } };
  expect(v.safeParse(RelationSchema, relation).output).toEqual(relation);
});
