import { describe, expect, test } from "vitest";
import { checkItinerary } from "./check.ts";
import { group, stay } from "./fixtures.ts";

describe("checkItinerary", () => {
  test("通る旅程は ok を返す", () => {
    const result = checkItinerary(group);
    expect(result.type).toBe("ok");
    if (result.type === "ok") {
      expect(result.group.title).toBe("山登り");
      expect(result.items).toHaveLength(2);
    }
  });

  test("検査の誤りは schema を返す", () => {
    const result = checkItinerary({ ...group, entries: [] });
    expect(result).toEqual({
      type: "error",
      reason: "schema",
      messages: ["entries: Must not be empty."],
    });
  });

  test("先頭の Location が null の Event は例外を投げず schema を返す", () => {
    const { mainLocationId: _removed, ...event } = stay as Record<
      string,
      unknown
    >;
    const result = checkItinerary({
      ...group,
      entries: [{ ...event, locations: { a: null } }],
    });
    expect(result).toEqual({
      type: "error",
      reason: "schema",
      messages: ["entries[0].locations.a: Must be an object."],
    });
  });

  test("timeZone が Factory で duration のある Event は convert を返す", () => {
    const result = checkItinerary({
      ...group,
      entries: [{ ...stay, timeZone: "Factory" }],
    });
    expect(result).toMatchObject({ type: "error", reason: "convert" });
  });

  test.each(["uid", "updated"])(
    "Event の %s が無ければ Must be set. の 1 行だけ返す",
    (key) => {
      const { [key]: _removed, ...broken } = stay as Record<string, unknown>;
      const result = checkItinerary({ ...group, entries: [broken] });
      expect(result).toEqual({
        type: "error",
        reason: "schema",
        messages: [`entries[0].${key}: Must be set.`],
      });
    },
  );
});
