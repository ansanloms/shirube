import * as v from "valibot";
import { groupProperties } from "../jscalendar/group.ts";
import { objectOnly } from "../jscalendar/map.ts";
import { type ItineraryEvent, ItineraryEventSchema } from "./event.ts";

const REQUIRED_MESSAGE = "Must be set.";
const NOT_EMPTY_MESSAGE = "Must not be empty.";

const requiredString = () =>
  v.pipe(
    v.custom<string>((input) => input !== undefined, REQUIRED_MESSAGE),
    v.string(),
    v.check((input) => input !== "", NOT_EMPTY_MESSAGE),
  );

const isNonArrayObject = (input: unknown): input is Record<string, unknown> =>
  typeof input === "object" && input !== null && !Array.isArray(input);

const crossEntryChecks = v.rawCheck<ItineraryEvent[]>(
  ({ dataset, addIssue }) => {
    const input: unknown = dataset.value;
    if (!Array.isArray(input)) {
      return;
    }
    const entries: unknown[] = input;
    const item = (index: number, entry: unknown) =>
      ({
        type: "array",
        origin: "value",
        input: entries,
        key: index,
        value: entry,
      }) as const;
    const seen = new Set<string>();
    const first = isNonArrayObject(entries[0])
      ? entries[0].timeZone
      : undefined;
    entries.forEach((entry, index) => {
      if (!isNonArrayObject(entry)) {
        return;
      }
      const { uid, timeZone } = entry;
      if (typeof uid === "string") {
        if (seen.has(uid)) {
          addIssue({
            message: "Must not be duplicated.",
            input: uid,
            path: [
              item(index, entry),
              {
                type: "object",
                origin: "value",
                input: entry,
                key: "uid",
                value: uid,
              },
            ],
          });
        }
        seen.add(uid);
      }
      if (
        index > 0 &&
        typeof first === "string" &&
        typeof timeZone === "string" &&
        timeZone !== first
      ) {
        addIssue({
          message: 'Must be the same as "timeZone" of the first entry.',
          input: timeZone,
          path: [
            item(index, entry),
            {
              type: "object",
              origin: "value",
              input: entry,
              key: "timeZone",
              value: timeZone,
            },
          ],
        });
      }
    });
  },
);

export const ItineraryGroupSchema = v.pipe(
  objectOnly(),
  v.looseObject(
    {
      ...groupProperties,
      uid: requiredString(),
      title: requiredString(),
      entries: v.pipe(
        v.array(ItineraryEventSchema, "Must be an array."),
        v.minLength(1, NOT_EMPTY_MESSAGE),
        crossEntryChecks,
      ),
    },
    () => REQUIRED_MESSAGE,
  ),
);
export type ItineraryGroup = v.InferOutput<typeof ItineraryGroupSchema>;
