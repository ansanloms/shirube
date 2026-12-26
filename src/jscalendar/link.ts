import * as v from "valibot";
import { booleanSet, objectOnly } from "./map.ts";
import { UnsignedIntSchema } from "./types.ts";

// RFC 3986 3.1
const HREF_SCHEME = /^[A-Za-z][A-Za-z0-9+.-]*:/;

// draft 1.5.11
export const LinkSchema = v.pipe(
  objectOnly(),
  v.looseObject({
    // draft 1.4.4
    "@type": v.optional(v.literal("Link", 'Must be "Link".')),
    // draft 1.5.11
    href: v.pipe(
      v.string(),
      v.regex(HREF_SCHEME, "Must be a URI starting with a scheme."),
    ),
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
      'Must have "rel" equal to "icon".',
    ),
    ["display"],
  ),
);
export type Link = v.InferOutput<typeof LinkSchema>;
