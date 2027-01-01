import * as v from "valibot";
import { GroupEntryEventSchema } from "../jscalendar/event.ts";

export const KINDS = ["move", "stay", "checkpoint", "day", "task"] as const;
export type ItineraryKind = (typeof KINDS)[number];
const DATE_ONLY_KINDS: readonly string[] = ["day", "task"];
const DATE_ONLY_DURATION = /^P([0-9]*[1-9][0-9]*)([DW])$/;
const TIME_OF_DAY = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

type Keywords = Readonly<Record<string, true>> | undefined;

type DateOnlyFields = {
  readonly showWithoutTime?: boolean | undefined;
  readonly start?: string | undefined;
  readonly duration?: string | undefined;
  readonly keywords?: Keywords;
};

const isDateOnly = ({ showWithoutTime }: DateOnlyFields): boolean =>
  showWithoutTime === true;

const kindsOf = (keywords: Keywords): readonly string[] =>
  keywords === undefined
    ? []
    : KINDS.filter((kind) => Object.hasOwn(keywords, kind));

const kindOf = ({ keywords }: DateOnlyFields): string | undefined => {
  const kinds = kindsOf(keywords);
  return kinds.length === 1 ? kinds[0] : undefined;
};

const isMultiDay = ({ duration }: DateOnlyFields): boolean => {
  const match =
    duration === undefined ? null : DATE_ONLY_DURATION.exec(duration);
  return match !== null && (match[2] === "W" || Number(match[1]) >= 2);
};

const hasMidnightStart = (event: DateOnlyFields): boolean =>
  !isDateOnly(event) ||
  event.start === undefined ||
  event.start.endsWith("T00:00:00");

const hasDateOnlyDuration = (event: DateOnlyFields): boolean =>
  !isDateOnly(event) ||
  (event.duration !== undefined && DATE_ONLY_DURATION.test(event.duration));

const hasOneKind = ({ keywords }: DateOnlyFields): boolean =>
  kindsOf(keywords).length === 1;

const hasDateOnlyKind = (event: DateOnlyFields): boolean => {
  const kind = kindOf(event);
  return (
    !isDateOnly(event) || kind === undefined || DATE_ONLY_KINDS.includes(kind)
  );
};

const isDateOnlyIfDay = (event: DateOnlyFields): boolean =>
  kindOf(event) !== "day" || isDateOnly(event);

const hasDayKindIfMultiDay = (event: DateOnlyFields): boolean => {
  const kind = kindOf(event);
  return (
    !isDateOnly(event) ||
    !isMultiDay(event) ||
    kind === undefined ||
    kind === "day"
  );
};

const isRangeIfMove = (event: DateOnlyFields): boolean =>
  kindOf(event) !== "move" ||
  (event.duration !== undefined && !isDateOnly(event));

const isObjectInput = (input: unknown): boolean =>
  typeof input === "object" && input !== null && !Array.isArray(input);

type LocationFields = {
  readonly mainLocationId?: string | undefined;
  readonly locations?:
    | Readonly<Record<string, { readonly name?: string | undefined }>>
    | undefined;
};

const hasNamedFirstLocation = ({
  mainLocationId,
  locations,
}: LocationFields): boolean => {
  const first = Object.values(locations ?? {})[0];
  return (
    mainLocationId !== undefined ||
    !isObjectInput(first) ||
    typeof first?.name === "string"
  );
};

const REQUIRED_MESSAGE = "Must be set.";

const requiredEntry = <TValue>() =>
  v.custom<TValue>((input) => input !== undefined, REQUIRED_MESSAGE);

const isNotEmpty = (input: string): boolean => input !== "";

const notSetMessage = (issue: v.ObjectIssue | v.LooseObjectIssue): string =>
  issue.path === undefined ? "Must be an object." : REQUIRED_MESSAGE;

const TimeOfDaySchema = v.pipe(
  v.string("Must be a string."),
  v.regex(TIME_OF_DAY, "Must be in the format HH:MM from 00:00 to 23:59."),
);

const itineraryEntries = v.looseObject(
  {
    uid: v.pipe(
      requiredEntry<string>(),
      v.check(isNotEmpty, "Must not be empty."),
    ),
    updated: requiredEntry<string>(),
    title: v.pipe(
      requiredEntry<string>(),
      v.check(isNotEmpty, "Must not be empty."),
    ),
    start: requiredEntry<string>(),
    timeZone: requiredEntry<string>(),
    keywords: requiredEntry<Record<string, true>>(),
    "ansanloms.org:cutoff": v.optional(
      v.object(
        { time: TimeOfDaySchema, action: v.string("Must be a string.") },
        notSetMessage,
      ),
    ),
    "ansanloms.org:deadline": v.optional(TimeOfDaySchema),
    "ansanloms.org:proposed": v.optional(v.string("Must be a string.")),
  },
  notSetMessage,
);

const REQUIRED_BY_JSCALENDAR = ["uid", "updated"] as const;
const PLACEHOLDERS: Readonly<
  Record<(typeof REQUIRED_BY_JSCALENDAR)[number], string>
> = {
  uid: "",
  updated: "1970-01-01T00:00:00Z",
};

const fillMissing = (
  input: Record<string, unknown>,
): Record<string, unknown> => {
  const filled = { ...input };
  for (const key of REQUIRED_BY_JSCALENDAR) {
    if (!Object.hasOwn(filled, key)) {
      filled[key] = PLACEHOLDERS[key];
    }
  }
  return filled;
};

const GroupEntryWithoutRequired = v.pipe(
  v.custom<Record<string, unknown>>(isObjectInput),
  v.transform(fillMissing),
  GroupEntryEventSchema,
);

const lenientForNonObject = v.custom<v.InferOutput<typeof itineraryEntries>>(
  () => true,
);

export const ItineraryEventSchema = v.pipe(
  v.intersect([
    v.lazy((input) =>
      isObjectInput(input) ? GroupEntryWithoutRequired : GroupEntryEventSchema,
    ),
    v.lazy((input) =>
      isObjectInput(input) ? itineraryEntries : lenientForNonObject,
    ),
  ]),
  v.forward(
    v.partialCheck(
      [["showWithoutTime"], ["start"]],
      hasMidnightStart,
      'Must be at T00:00:00 when "showWithoutTime" is true.',
    ),
    ["start"],
  ),
  v.forward(
    v.partialCheck(
      [["showWithoutTime"], ["duration"]],
      hasDateOnlyDuration,
      'Must be PnD or PnW (n is 1 or more) when "showWithoutTime" is true.',
    ),
    ["duration"],
  ),
  v.forward(
    v.partialCheck(
      [["keywords"]],
      hasOneKind,
      `Must have exactly one of ${KINDS.join(", ")}.`,
    ),
    ["keywords"],
  ),
  v.forward(
    v.partialCheck(
      [["showWithoutTime"], ["keywords"]],
      hasDateOnlyKind,
      'Must be day or task when "showWithoutTime" is true.',
    ),
    ["keywords"],
  ),
  v.forward(
    v.partialCheck(
      [["showWithoutTime"], ["keywords"]],
      isDateOnlyIfDay,
      'Must set "showWithoutTime" to true when it has day.',
    ),
    ["keywords"],
  ),
  v.forward(
    v.partialCheck(
      [["showWithoutTime"], ["keywords"], ["duration"]],
      hasDayKindIfMultiDay,
      "Must be day when it spans more than one day.",
    ),
    ["keywords"],
  ),
  v.forward(
    v.partialCheck(
      [["showWithoutTime"], ["keywords"], ["duration"]],
      isRangeIfMove,
      'Must set "duration" and not set "showWithoutTime" to true when it has move.',
    ),
    ["keywords"],
  ),
  v.forward(
    v.partialCheck(
      [["showWithoutTime"], ["ansanloms.org:cutoff"]],
      (event: DateOnlyFields & { readonly "ansanloms.org:cutoff"?: unknown }) =>
        !isDateOnly(event) || event["ansanloms.org:cutoff"] === undefined,
      'Must not be set when "showWithoutTime" is true.',
    ),
    ["ansanloms.org:cutoff"],
  ),
  v.forward(
    v.partialCheck(
      [["showWithoutTime"], ["ansanloms.org:deadline"]],
      (
        event: DateOnlyFields & { readonly "ansanloms.org:deadline"?: unknown },
      ) => !isDateOnly(event) || event["ansanloms.org:deadline"] === undefined,
      'Must not be set when "showWithoutTime" is true.',
    ),
    ["ansanloms.org:deadline"],
  ),
  v.forward(
    v.partialCheck(
      [["mainLocationId"], ["locations"]],
      hasNamedFirstLocation,
      'The first Location must have "name" when "mainLocationId" is absent.',
    ),
    ["locations"],
  ),
);
export type ItineraryEvent = v.InferOutput<typeof ItineraryEventSchema>;
