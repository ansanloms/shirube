import * as v from "valibot";
import { LinkSchema } from "./link.ts";
import { LocationSchema } from "./location.ts";
import { booleanSet, idMap, objectOnly, stringMap } from "./map.ts";
import { RelationSchema } from "./relation.ts";
import {
  DurationSchema,
  IdSchema,
  LocalDateTimeSchema,
  TimeZoneIdSchema,
  UnsignedIntSchema,
  UtcDateTimeSchema,
} from "./types.ts";

type Locations = Readonly<
  Record<string, { readonly name?: string | undefined }>
>;

// draft 3.2.6
const hasNamedLocation = ({
  mainLocationId,
  locations,
}: {
  readonly mainLocationId?: string | undefined;
  readonly locations?: Locations | undefined;
}): boolean => {
  if (mainLocationId === undefined) {
    return true;
  }
  const main =
    locations !== undefined && Object.hasOwn(locations, mainLocationId)
      ? locations[mainLocationId]
      : undefined;
  return main !== undefined && typeof main.name === "string";
};

// draft 4.1.2
const hasTimeZoneForEnd = ({
  endTimeZone,
  timeZone,
}: {
  readonly endTimeZone?: string | undefined;
  readonly timeZone?: string | undefined;
}): boolean => endTimeZone === undefined || timeZone !== undefined;

// draft 4.1
const hasStartOrMethod = ({
  start,
  method,
}: {
  readonly start?: string | undefined;
  readonly method?: string | undefined;
}): boolean => start !== undefined || method !== undefined;

const MAIN_LOCATION_MESSAGE =
  'Must match a key in "locations" whose Location has "name".';
const END_TIME_ZONE_MESSAGE = 'Must not be set unless "timeZone" is set.';
const START_MESSAGE = 'Must be set unless "method" is set.';

const eventEntries = {
  // draft 2.2
  "@type": v.literal("Event", 'Must be "Event".'),
  // draft 3.1.1
  uid: v.string(),
  // draft 3.1.6
  updated: UtcDateTimeSchema,
  // draft 3.1.5
  created: v.optional(UtcDateTimeSchema),
  // draft 3.1.7
  sequence: v.optional(UnsignedIntSchema),
  // draft 3.1.3
  relatedTo: v.optional(stringMap(RelationSchema)),
  // draft 3.2.1
  title: v.optional(v.string()),
  // draft 3.2.2
  description: v.optional(v.string()),
  // draft 3.2.3
  descriptionContentType: v.optional(v.string()),
  // draft 3.2.4
  showWithoutTime: v.optional(v.boolean()),
  // draft 3.2.5
  locations: v.optional(idMap(LocationSchema)),
  // draft 3.2.6
  mainLocationId: v.optional(IdSchema),
  // draft 3.2.8
  links: v.optional(idMap(LinkSchema)),
  // draft 3.2.10
  keywords: v.optional(booleanSet()),
  // draft 3.2.11
  categories: v.optional(booleanSet()),
  // draft 3.6.1
  start: v.optional(LocalDateTimeSchema),
  // draft 3.6.2
  timeZone: v.optional(TimeZoneIdSchema),
  // draft 4.1.1
  duration: v.optional(DurationSchema),
  // draft 4.1.2
  endTimeZone: v.optional(TimeZoneIdSchema),
  // draft 3.1.8
  method: v.optional(v.string()),
};

// draft 2.2・3.1.2
export const EventSchema = v.pipe(
  objectOnly(),
  v.looseObject({
    ...eventEntries,
    // draft 3.1.2
    version: v.literal("2.0", 'Must be "2.0".'),
  }),
  v.forward(
    v.partialCheck(
      [["mainLocationId"], ["locations"]],
      hasNamedLocation,
      MAIN_LOCATION_MESSAGE,
    ),
    ["mainLocationId"],
  ),
  v.forward(
    v.partialCheck(
      [["endTimeZone"], ["timeZone"]],
      hasTimeZoneForEnd,
      END_TIME_ZONE_MESSAGE,
    ),
    ["endTimeZone"],
  ),
  v.forward(
    v.partialCheck([["start"], ["method"]], hasStartOrMethod, START_MESSAGE),
    ["start"],
  ),
);
export type Event = v.InferOutput<typeof EventSchema>;

// draft 3.1.2
export const GroupEntryEventSchema = v.pipe(
  objectOnly(),
  v.looseObject({
    ...eventEntries,
    // draft 3.1.2
    version: v.exactOptional(
      v.never('Must not set "version" in an entry of a Group.'),
    ),
  }),
  v.forward(
    v.partialCheck(
      [["mainLocationId"], ["locations"]],
      hasNamedLocation,
      MAIN_LOCATION_MESSAGE,
    ),
    ["mainLocationId"],
  ),
  v.forward(
    v.partialCheck(
      [["endTimeZone"], ["timeZone"]],
      hasTimeZoneForEnd,
      END_TIME_ZONE_MESSAGE,
    ),
    ["endTimeZone"],
  ),
  v.forward(
    v.partialCheck([["start"], ["method"]], hasStartOrMethod, START_MESSAGE),
    ["start"],
  ),
);
export type GroupEntryEvent = v.InferOutput<typeof GroupEntryEventSchema>;
