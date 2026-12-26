import * as v from "valibot";
import { expect, test } from "vitest";
import { LinkSchema } from "./link.ts";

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
    {
      href: "https://example.com/",
      contentType: "image/png",
      size: 0,
      title: "地図",
    },
    { href: "https://example.com/", size: 2 ** 53 - 1 },
    { href: "https://example.com/", rel: "enclosure" },
    { href: "https://example.com/", rel: "icon", display: {} },
    {
      href: "https://example.com/",
      rel: "icon",
      display: { badge: true, "example.com:x": true },
    },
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
    {
      href: "https://example.com/",
      rel: "enclosure",
      display: { badge: true },
    },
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

test("looseObject: 未知のプロパティとベンダー拡張が出力に残る", () => {
  const link = { href: "https://example.com/", "example.com:foo": 1, cid: "x" };
  expect(v.safeParse(LinkSchema, link).output).toEqual(link);
});
