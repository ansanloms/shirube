import * as v from "valibot";
import { expect, expectTypeOf, test } from "vitest";
import type { ItineraryKind } from "./event.ts";
import { ItineraryGroupSchema } from "./group.ts";
import { type ItineraryItem, toItineraryItems } from "./item.ts";

const base = {
  "@type": "Event",
  uid: "7c1b2a40-5e0d-4f6a-9b3c-1d2e3f4a5b6c",
  updated: "2024-05-01T00:00:00Z",
  title: "山頂",
  timeZone: "Asia/Tokyo",
};

const checkpoint = {
  ...base,
  start: "2024-05-03T09:00:00",
  keywords: { checkpoint: true },
};
const stay = {
  ...base,
  uid: "0e9d8c7b-6a5f-4e3d-8c2b-1a0f9e8d7c6b",
  title: "駐車場",
  start: "2024-05-03T10:00:00",
  duration: "PT1H",
  keywords: { stay: true },
};
const move = {
  ...base,
  start: "2024-05-03T08:00:00",
  duration: "PT2H40M",
  keywords: { move: true },
};
const dateOnly = {
  ...base,
  showWithoutTime: true,
  start: "2024-05-03T00:00:00",
  duration: "P1D",
  keywords: { day: true },
};
const task = { ...dateOnly, keywords: { task: true } };

const toGroup = (...entries: unknown[]) =>
  v.parse(ItineraryGroupSchema, {
    "@type": "Group",
    version: "2.0",
    uid: "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
    updated: "2024-05-01T00:00:00Z",
    title: "山登り",
    entries,
  });

const convert = (entry: unknown): ItineraryItem => {
  const [item] = toItineraryItems(toGroup(entry));
  if (item === undefined) {
    throw new Error("no item");
  }
  return item;
};

const timeOf = (entry: unknown) => {
  const { time } = convert(entry);
  return {
    type: time.type,
    start: time.start.toString(),
    end: time.end?.toString(),
  };
};

test("時刻あり: duration があれば同じ日の end を返す", () => {
  expect(timeOf(move)).toEqual({
    type: "time",
    start: "2024-05-03T08:00:00",
    end: "2024-05-03T10:40:00",
  });
});

test("時刻あり: 日をまたぐ duration の end は翌日になる", () => {
  expect(
    timeOf({ ...move, start: "2024-05-03T20:00:00", duration: "PT14H30M" }),
  ).toEqual({
    type: "time",
    start: "2024-05-03T20:00:00",
    end: "2024-05-04T10:30:00",
  });
});

test("時刻あり: duration が無ければ end は undefined", () => {
  expect(timeOf(checkpoint)).toEqual({
    type: "time",
    start: "2024-05-03T09:00:00",
    end: undefined,
  });
});

test("時刻あり: 週と時間を含む duration でも end を返す", () => {
  expect(timeOf({ ...stay, duration: "P1W" }).end).toBe("2024-05-10T10:00:00");
  expect(timeOf({ ...stay, duration: "P1DT2H" }).end).toBe(
    "2024-05-04T12:00:00",
  );
});

test.each([
  ["P1D", "2024-05-03"],
  ["P2D", "2024-05-04"],
  ["P1W", "2024-05-09"],
])("日付だけ: %s の end は最後の日 %s", (duration, end) => {
  expect(timeOf({ ...dateOnly, duration })).toEqual({
    type: "date",
    start: "2024-05-03",
    end,
  });
});

test("日付だけ: 月末をまたぐ P3D の end は翌月になる", () => {
  expect(
    timeOf({ ...dateOnly, start: "2024-05-30T00:00:00", duration: "P3D" }),
  ).toEqual({
    type: "date",
    start: "2024-05-30",
    end: "2024-06-01",
  });
});

test("夏時間: 開始をまたぐ PT24H と P1D の end は 1 時間ずれる", () => {
  const start = "2026-03-07T12:00:00";
  expect(
    timeOf({ ...stay, timeZone: "America/New_York", start, duration: "PT24H" })
      .end,
  ).toBe("2026-03-08T13:00:00");
  expect(
    timeOf({ ...stay, timeZone: "America/New_York", start, duration: "P1D" })
      .end,
  ).toBe("2026-03-08T12:00:00");
});

test.each<[string, unknown, ItineraryKind]>([
  ["move", move, "move"],
  ["stay", stay, "stay"],
  ["checkpoint", checkpoint, "checkpoint"],
  ["day", dateOnly, "day"],
  ["task", task, "task"],
])("種別: %s", (_, entry, kind) => {
  expect(convert(entry).kind).toBe(kind);
});

test("種別: 種別のほかのキーワードがあっても種別を返す", () => {
  expect(
    convert({ ...checkpoint, keywords: { latest: true, checkpoint: true } })
      .kind,
  ).toBe("checkpoint");
});

test("uid・title は Event と同じ", () => {
  expect(convert(stay)).toMatchObject({ uid: stay.uid, title: "駐車場" });
});

const named = { name: "山頂", coordinates: "geo:35.6312,139.0354" };
const parking = { name: "駐車場", coordinates: "geo:35.6,139.0" };

test("場所: mainLocationId の Location を使う", () => {
  expect(
    convert({
      ...stay,
      locations: { a: parking, b: named },
      mainLocationId: "b",
    }).location,
  ).toEqual({
    name: "山頂",
    position: { latitude: 35.6312, longitude: 139.0354 },
  });
});

test("場所: mainLocationId が無ければ最初の Location を使う", () => {
  expect(
    convert({ ...stay, locations: { first: parking, second: named } }).location,
  ).toEqual({
    name: "駐車場",
    position: { latitude: 35.6, longitude: 139 },
  });
});

test("場所: 最初の Location は Object.keys の順で、整数に見えるキーが先に来る", () => {
  expect(
    convert({ ...stay, locations: { b: parking, a: named } }).location?.name,
  ).toBe("駐車場");
  expect(
    convert({ ...stay, locations: { "2": parking, "1": named } }).location
      ?.name,
  ).toBe("山頂");
});

test("場所: name だけの Location は position が undefined", () => {
  expect(
    convert({ ...stay, locations: { a: { name: "山頂" } } }).location,
  ).toEqual({
    name: "山頂",
    position: undefined,
  });
});

test("場所: coordinates だけの Location は name が undefined", () => {
  expect(
    convert({ ...stay, locations: { a: { coordinates: "geo:35.6,139.0" } } })
      .location,
  ).toEqual({ name: undefined, position: { latitude: 35.6, longitude: 139 } });
});

test("場所: locations が無い、または空なら undefined", () => {
  expect(convert(stay).location).toBeUndefined();
  expect(convert({ ...stay, locations: {} }).location).toBeUndefined();
});

test("場所: crs が wgs84 でない coordinates は position が undefined", () => {
  expect(
    convert({
      ...stay,
      locations: { a: { name: "山頂", coordinates: "geo:35,139;crs=foo" } },
    }).location,
  ).toEqual({ name: "山頂", position: undefined });
});

test.each(["http://example.com/a", "https://example.com/b?c=d"])(
  "links: %s は残る",
  (href) => {
    expect(
      convert({ ...stay, links: { a: { href, title: "地図" } } }).links,
    ).toEqual([{ title: "地図", href }]);
  },
);

test.each([
  ["https:example.com", "https://example.com/"],
  ["HTTPS://EXAMPLE.COM", "https://example.com/"],
  ["https://example.com/\n", "https://example.com/"],
])("links: href %j は正規化される", (href, expected) => {
  expect(
    convert({ ...stay, links: { a: { href, title: "地図" } } }).links,
  ).toEqual([{ title: "地図", href: expected }]);
});

test("links: title が空文字ならキーを title にする", () => {
  expect(
    convert({
      ...stay,
      links: { map: { href: "https://example.com/", title: "" } },
    }).links,
  ).toEqual([{ title: "map", href: "https://example.com/" }]);
});

test.each([
  "javascript:alert(1)",
  "data:text/html,<p>x</p>",
  "mailto:a@example.com",
  "ftp://example.com/a",
])("links: %s は落ちる", (href) => {
  expect(convert({ ...stay, links: { a: { href } } }).links).toEqual([]);
});

test("links: title が無ければキーを title にする", () => {
  expect(
    convert({ ...stay, links: { map: { href: "https://example.com/" } } })
      .links,
  ).toEqual([{ title: "map", href: "https://example.com/" }]);
});

test("links: links が無ければ空配列", () => {
  expect(convert(stay).links).toEqual([]);
  expect(convert({ ...stay, links: {} }).links).toEqual([]);
});

test("links: Object.keys の順で、落ちるものを除く", () => {
  expect(
    convert({
      ...stay,
      links: {
        b: { href: "https://example.com/b", title: "B" },
        bad: { href: "javascript:alert(1)" },
        a: { href: "https://example.com/a", title: "A" },
        "2": { href: "https://example.com/2", title: "Two" },
      },
    }).links.map((link) => link.title),
  ).toEqual(["Two", "B", "A"]);
});

test("entries と同じ順序と件数で返す", () => {
  const entries = [
    { ...dateOnly, uid: "uid-1", title: "登山の日" },
    { ...checkpoint, uid: "uid-2", title: "登山口" },
    { ...stay, uid: "uid-3" },
    { ...move, uid: "uid-4", title: "登り" },
  ];
  const items = toItineraryItems(toGroup(...entries));
  expect(items.map((item) => item.uid)).toEqual([
    "uid-1",
    "uid-2",
    "uid-3",
    "uid-4",
  ]);
  expect(items.map((item) => item.kind)).toEqual([
    "day",
    "checkpoint",
    "stay",
    "move",
  ]);
});

test("入力を書き換えない", () => {
  const group = toGroup({ ...stay, locations: { a: named } }, dateOnly);
  const before = structuredClone(group);
  toItineraryItems(group);
  expect(group).toEqual(before);
});

test("型: ItineraryItem・toItineraryItems", () => {
  expectTypeOf<ItineraryItem["kind"]>().toEqualTypeOf<ItineraryKind>();
  expectTypeOf(toItineraryItems).returns.toEqualTypeOf<ItineraryItem[]>();
});
