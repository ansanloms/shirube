import {
  type CheckResult,
  checkItinerary,
  failure,
  messageOf,
} from "./check.ts";

export type LoadResult =
  | CheckResult
  | {
      type: "error";
      reason: "url" | "fetch" | "json";
      messages: string[];
    };

export const loadItinerary = async (
  src: string,
  options: { baseUrl: string; fetch?: typeof fetch },
): Promise<LoadResult> => {
  if (typeof Temporal === "undefined") {
    return failure("convert", [
      "このブラウザは Temporal に対応していません。iOS と iPadOS は 27.3 以上、Chrome は 144 以上、Firefox は 139 以上で開いてください。",
    ]);
  }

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
    return failure("json", [
      `JSON として読み込めませんでした: ${messageOf(error)}`,
    ]);
  }

  return checkItinerary(json);
};
