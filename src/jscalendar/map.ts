import * as v from "valibot";
import { IdSchema } from "./types.ts";

const isNonArrayObject = (input: unknown): input is Record<string, unknown> =>
  typeof input === "object" && input !== null && !Array.isArray(input);

export const objectOnly = () =>
  v.custom<Record<string, unknown>>(isNonArrayObject, "Must be an object.");

const mapOf = <
  const TKey extends v.GenericSchema<string>,
  const TValue extends v.GenericSchema,
>(
  key: TKey,
  value: TValue,
) =>
  v.pipe(
    v.custom<Record<string, v.InferOutput<TValue>>>(
      isNonArrayObject,
      "Must be an object whose keys and values each satisfy their conditions.",
    ),
    v.rawCheck(({ dataset, addIssue }) => {
      if (!dataset.typed) {
        return;
      }
      const input: Record<string, unknown> = dataset.value;
      for (const [k, entry] of Object.entries(input)) {
        const item = {
          type: "object",
          origin: "key",
          input,
          key: k,
          value: entry,
        } as const;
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
export const booleanSet = (key: v.GenericSchema<string> = v.string()) =>
  mapOf(key, v.literal(true, "Must be true."));

// draft 1.4.2
export const idMap = <const TValue extends v.GenericSchema>(value: TValue) =>
  mapOf(IdSchema, value);

// draft 1.4.2
export const stringMap = <const TValue extends v.GenericSchema>(
  value: TValue,
) => mapOf(v.string(), value);
