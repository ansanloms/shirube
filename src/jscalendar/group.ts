import * as v from "valibot";
import { GroupEntryEventSchema } from "./event.ts";
import { LinkSchema } from "./link.ts";
import { booleanSet, idMap, objectOnly } from "./map.ts";
import { UtcDateTimeSchema } from "./types.ts";

// draft 4.2.1
const OtherEntrySchema = v.pipe(
  objectOnly(),
  v.looseObject({
    "@type": v.string("Must be a string."),
  }),
);

// draft 4.2.1
const EntrySchema = v.lazy((input) =>
  v.is(objectOnly(), input) && input["@type"] === "Event"
    ? GroupEntryEventSchema
    : OtherEntrySchema,
);

// draft 2.3・3.1.2・4.2
export const groupProperties = {
  // draft 2.3
  "@type": v.literal("Group", 'Must be "Group".'),
  // draft 3.1.2
  version: v.literal("2.0", 'Must be "2.0".'),
  // draft 4.2
  uid: v.optional(v.string()),
  // draft 4.2
  updated: v.optional(UtcDateTimeSchema),
  // draft 3.1.5
  created: v.optional(UtcDateTimeSchema),
  // draft 3.2.1
  title: v.optional(v.string()),
  // draft 3.2.2
  description: v.optional(v.string()),
  // draft 3.2.3
  descriptionContentType: v.optional(v.string()),
  // draft 3.2.8
  links: v.optional(idMap(LinkSchema)),
  // draft 3.2.10
  keywords: v.optional(booleanSet()),
  // draft 3.2.11
  categories: v.optional(booleanSet()),
};

// draft 2.3・3.1.2・4.2
export const GroupSchema = v.pipe(
  objectOnly(),
  v.looseObject({
    ...groupProperties,
    // draft 4.2.1
    entries: v.array(EntrySchema, "Must be an array."),
  }),
);
export type Group = v.InferOutput<typeof GroupSchema>;
