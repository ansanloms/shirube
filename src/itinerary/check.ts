import * as v from "valibot";
import { type ItineraryGroup, ItineraryGroupSchema } from "./group.ts";
import { type ItineraryItem, toItineraryItems } from "./item.ts";

export type CheckResult =
  | { type: "ok"; group: ItineraryGroup; items: ItineraryItem[] }
  | { type: "error"; reason: "schema" | "convert"; messages: string[] };

export const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

export const failure = <Reason extends string>(
  reason: Reason,
  messages: string[],
) => ({ type: "error", reason, messages }) as const;

const pathOf = (issue: v.BaseIssue<unknown>): string =>
  (issue.path ?? []).reduce(
    (text, item, index) =>
      item.type === "array"
        ? `${text}[${String(item.key)}]`
        : `${text}${index === 0 ? "" : "."}${String(item.key)}`,
    "",
  );

const describeIssue = (issue: v.BaseIssue<unknown>): string => {
  const path = pathOf(issue);
  return path === "" ? issue.message : `${path}: ${issue.message}`;
};

export const checkItinerary = (json: unknown): CheckResult => {
  const parsed = v.safeParse(ItineraryGroupSchema, json);
  if (!parsed.success) {
    return failure("schema", parsed.issues.map(describeIssue));
  }

  try {
    return {
      type: "ok",
      group: parsed.output,
      items: toItineraryItems(parsed.output),
    };
  } catch (error) {
    return failure("convert", [messageOf(error)]);
  }
};
