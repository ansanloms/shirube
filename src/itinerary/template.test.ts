import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { KINDS } from "./event.ts";
import { checkItinerary } from "./load.ts";

const template: unknown = JSON.parse(
  readFileSync(new URL("../../skills/shirube/assets/itinerary.json", import.meta.url), "utf-8"),
);

const entries = (): Record<string, unknown>[] => {
  const result = checkItinerary(template);
  if (result.type !== "ok") {
    throw new Error("template is not valid");
  }
  return result.group.entries as Record<string, unknown>[];
};

describe("旅程のテンプレート", () => {
  test("checkItinerary が ok を返す", () => {
    expect(checkItinerary(template).type).toBe("ok");
  });

  test("種別 5 つが全部出てくる", () => {
    const kinds = new Set(
      entries().flatMap((entry) => Object.keys(entry.keywords as Record<string, true>)),
    );
    for (const kind of KINDS) {
      expect(kinds.has(kind)).toBe(true);
    }
  });

  test("日付だけの Event がある", () => {
    expect(entries().some((entry) => entry.showWithoutTime === true)).toBe(true);
  });

  test("座標つきの場所がある", () => {
    const found = entries().some((entry) =>
      Object.values((entry.locations ?? {}) as Record<string, { coordinates?: string }>).some(
        (location) => location.coordinates?.startsWith("geo:"),
      ),
    );
    expect(found).toBe(true);
  });

  test("座標の無い場所だけを持つ Event がある", () => {
    const found = entries().some((entry) => {
      const locations = Object.values(
        (entry.locations ?? {}) as Record<string, { coordinates?: string }>,
      );
      return (
        locations.length > 0 && locations.every((location) => location.coordinates === undefined)
      );
    });
    expect(found).toBe(true);
  });

  test("links を持つ Event がある", () => {
    expect(entries().some((entry) => entry.links !== undefined)).toBe(true);
  });

  test.each(["ansanloms.org:cutoff", "ansanloms.org:deadline", "ansanloms.org:proposed"])(
    "独自プロパティ %s を持つ Event がある",
    (key) => {
      expect(entries().some((entry) => entry[key] !== undefined)).toBe(true);
    },
  );
});
