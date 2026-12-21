import * as v from "valibot";
import { LOCATION_TYPES } from "./locationTypes.ts";
import { GeoUriSchema, IdSchema, UnsignedIntSchema } from "./types.ts";

const isNonArrayObject = (input: unknown): input is Record<string, unknown> =>
  typeof input === "object" && input !== null && !Array.isArray(input);

const objectOnly = () =>
  v.custom<Record<string, unknown>>(isNonArrayObject, "オブジェクトにしてください。");

const mapOf = <const TKey extends v.GenericSchema<string>, const TValue extends v.GenericSchema>(
  key: TKey,
  value: TValue,
) =>
  v.pipe(
    v.custom<Record<string, v.InferOutput<TValue>>>(
      isNonArrayObject,
      "キーと値がそれぞれ条件を満たすオブジェクトにしてください。",
    ),
    v.rawCheck(({ dataset, addIssue }) => {
      if (!dataset.typed) {
        return;
      }
      const input: Record<string, unknown> = dataset.value;
      for (const [k, entry] of Object.entries(input)) {
        const item = { type: "object", origin: "key", input, key: k, value: entry } as const;
        const keyResult = v.safeParse(key, k);
        for (const issue of keyResult.issues ?? []) {
          addIssue({
            message: issue.message,
            input: issue.input,
            expected: issue.expected ?? undefined,
            received: issue.received,
            path: [item],
          });
        }
        const valueResult = v.safeParse(value, entry);
        for (const issue of valueResult.issues ?? []) {
          addIssue({
            message: issue.message,
            input: issue.input,
            expected: issue.expected ?? undefined,
            received: issue.received,
            path: [{ ...item, origin: "value" }, ...(issue.path ?? [])],
          });
        }
      }
    }),
  );

// draft 1.4.2
const booleanSet = (key: v.GenericSchema<string> = v.string()) =>
  mapOf(key, v.literal(true, "true にしてください。"));

// draft 1.4.2
const idMap = <const TValue extends v.GenericSchema>(value: TValue) => mapOf(IdSchema, value);

// RFC 3986 3.1
const HREF_SCHEME = /^[A-Za-z][A-Za-z0-9+.-]*:/;

// draft 1.5.11
export const LinkSchema = v.pipe(
  objectOnly(),
  v.looseObject({
    // draft 1.4.4
    "@type": v.optional(v.literal("Link", '"Link" にしてください。')),
    // draft 1.5.11
    href: v.pipe(v.string(), v.regex(HREF_SCHEME, "scheme で始まる URI にしてください。")),
    // draft 1.5.11
    contentType: v.optional(v.string()),
    // draft 1.5.11
    size: v.optional(UnsignedIntSchema),
    // draft 1.5.11
    rel: v.optional(v.string()),
    // draft 1.5.11
    display: v.optional(booleanSet()),
    // draft 1.5.11
    title: v.optional(v.string()),
  }),
  v.forward(
    v.check(
      (link) => link.display === undefined || link.rel === "icon",
      '"rel" を "icon" にしてください。',
    ),
    ["display"],
  ),
);
export type Link = v.InferOutput<typeof LinkSchema>;

// draft 1.5.10
export const RelationSchema = v.pipe(
  objectOnly(),
  v.looseObject({
    // draft 1.4.4
    "@type": v.optional(v.literal("Relation", '"Relation" にしてください。')),
    // draft 1.5.10
    relation: v.optional(booleanSet()),
  }),
);
export type Relation = v.InferOutput<typeof RelationSchema>;

// draft 3.2.5
export const LocationSchema = v.pipe(
  objectOnly(),
  v.check(
    (location) => Object.keys(location).some((key) => key !== "@type"),
    '"@type" 以外のプロパティを 1 つ以上持たせてください。',
  ),
  v.looseObject({
    // draft 1.4.4
    "@type": v.optional(v.literal("Location", '"Location" にしてください。')),
    // draft 3.2.5
    name: v.optional(v.string()),
    // draft 3.2.5
    locationTypes: v.optional(
      booleanSet(
        v.pipe(
          v.string(),
          v.check(
            (key) => LOCATION_TYPES.has(key),
            "Location Types Registry の Token にしてください。",
          ),
        ),
      ),
    ),
    // draft 3.2.5
    coordinates: v.optional(GeoUriSchema),
    // draft 3.2.5
    links: v.optional(
      v.pipe(
        idMap(LinkSchema),
        v.check(
          (links) => Object.keys(links).length > 0,
          "1 件以上の Link にするか、省略してください。",
        ),
      ),
    ),
  }),
);
export type Location = v.InferOutput<typeof LocationSchema>;
