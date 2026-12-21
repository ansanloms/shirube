import * as v from "valibot";
import { type ItineraryGroup, ItineraryGroupSchema } from "./group.ts";
import { type ItineraryItem, toItineraryItems } from "./item.ts";

export type CheckResult =
  | { type: "ok"; group: ItineraryGroup; items: ItineraryItem[] }
  | { type: "error"; reason: "schema" | "convert"; messages: string[] };

export type LoadResult =
  | CheckResult
  | {
      type: "error";
      reason: "url" | "fetch" | "json";
      messages: string[];
    };

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const failure = <Reason extends "url" | "fetch" | "json" | "schema" | "convert">(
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

  if (typeof Temporal === "undefined") {
    return failure("convert", [
      "このブラウザは Temporal に対応していません。iOS と iPadOS は 27.3 以上、Chrome は 144 以上、Firefox は 139 以上で開いてください。",
    ]);
  }

  try {
    return { type: "ok", group: parsed.output, items: toItineraryItems(parsed.output) };
  } catch (error) {
    return failure("convert", [messageOf(error)]);
  }
};

export const loadItinerary = async (
  src: string,
  options: { baseUrl: string; fetch?: typeof fetch },
): Promise<LoadResult> => {
  let url: URL;
  try {
    url = new URL(src, options.baseUrl);
  } catch (error) {
    return failure("url", [`URL を解決できませんでした: ${messageOf(error)}`]);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return failure("url", [
      `http: または https: の URL だけ取得できます (指定されたスキーム: ${url.protocol})`,
    ]);
  }

  let response: Response;
  try {
    response = await (options.fetch ?? globalThis.fetch)(url);
  } catch (error) {
    return failure("fetch", [
      `取得に失敗しました: ${messageOf(error)}`,
      "考えられる原因: ネットワークに接続できない、別のオリジンの URL に CORS の許可が無い、https のページから http の URL を取得しようとした。",
    ]);
  }
  if (!response.ok) {
    return failure("fetch", [`取得に失敗しました: HTTP ${response.status}`]);
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch (error) {
    return failure("json", [`JSON として読み込めませんでした: ${messageOf(error)}`]);
  }

  return checkItinerary(json);
};
