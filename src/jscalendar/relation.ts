import * as v from "valibot";
import { booleanSet, objectOnly } from "./map.ts";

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
