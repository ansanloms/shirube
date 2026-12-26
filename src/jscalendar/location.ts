import * as v from "valibot";
import { LinkSchema } from "./link.ts";
import { LOCATION_TYPES } from "./locationTypes.ts";
import { booleanSet, idMap, objectOnly } from "./map.ts";
import { GeoUriSchema } from "./types.ts";

// draft 3.2.5
export const LocationSchema = v.pipe(
  objectOnly(),
  v.check(
    (location) => Object.keys(location).some((key) => key !== "@type"),
    'Must have at least one property other than "@type".',
  ),
  v.looseObject({
    // draft 1.4.4
    "@type": v.optional(v.literal("Location", 'Must be "Location".')),
    // draft 3.2.5
    name: v.optional(v.string()),
    // draft 3.2.5
    locationTypes: v.optional(
      booleanSet(
        v.pipe(
          v.string(),
          v.check(
            (key) => LOCATION_TYPES.has(key),
            "Must be a token registered in the IANA Location Types Registry.",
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
          "Must be one or more Links, or omitted.",
        ),
      ),
    ),
  }),
);
export type Location = v.InferOutput<typeof LocationSchema>;
