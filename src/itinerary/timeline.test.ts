import * as v from "valibot";
import { expect, expectTypeOf, test } from "vitest";
import { ItineraryGroupSchema } from "./group.ts";
import { type ItineraryItem, toItineraryItems } from "./item.ts";
import {
  KIND_LABELS,
  dayLabel,
  timeLabel,
  toPins,
  toTimelineDays,
} from "./timeline.ts";

const base = {
  "@type": "Event",
  updated: "2024-05-01T00:00:00Z",
  title: "山頂",
  timeZone: "Asia/Tokyo",
};

const timed = (uid: string, start: string, extra: object = {}) => ({
  ...base,
  uid,
  title: uid,
  start,
  keywords: { checkpoint: true },
  ...extra,
});

const dated = (uid: string, start: string, duration = "P1D") => ({
  ...base,
  uid,
  title: uid,
  showWithoutTime: true,
  start,
  duration,
  keywords: { day: true },
});

const itemsOf = (...entries: unknown[]): ItineraryItem[] =>
  toItineraryItems(
    v.parse(ItineraryGroupSchema, {
      "@type": "Group",
      version: "2.0",
      uid: "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
      updated: "2024-05-01T00:00:00Z",
      title: "山登り",
      entries,
    }),
  );

const labelOf = (entry: unknown): string => {
  const [item] = itemsOf(entry);
  if (item === undefined) {
    throw new Error("no item");
  }
  return timeLabel(item.time);
};

const withPosition = {
  locations: { a: { name: "地点", coordinates: "geo:35.6,139.0" } },
};

test.each<[string, object, string]>([
  ["end なし", { start: "2024-05-03T09:00:00" }, "09:00"],
  ["分が 1 桁", { start: "2024-05-03T09:05:00" }, "09:05"],
  [
    "end が同じ日",
    { start: "2024-05-03T09:00:00", duration: "PT2H40M" },
    "09:00–11:40",
  ],
  [
    "end が start と同じ時刻",
    { start: "2024-05-03T09:00:00", duration: "PT0S" },
    "09:00",
  ],
  [
    "end が別の日",
    { start: "2024-05-03T20:00:00", duration: "PT14H30M" },
    "20:00–5/4 10:30",
  ],
  [
    "end が年をまたぐ",
    { start: "2024-12-31T22:00:00", duration: "PT3H" },
    "22:00–1/1 01:00",
  ],
  [
    "秒だけ違う (10 秒)",
    { start: "2024-05-03T09:00:30", duration: "PT10S" },
    "09:00",
  ],
  [
    "秒だけ違う (59 秒)",
    { start: "2024-05-03T09:00:00", duration: "PT59S" },
    "09:00",
  ],
  [
    "分が繰り上がる",
    { start: "2024-05-03T09:00:30", duration: "PT30S" },
    "09:00–09:01",
  ],
  [
    "秒は出さない",
    { start: "2024-05-03T09:00:45", duration: "PT1H" },
    "09:00–10:00",
  ],
])("timeLabel: 時刻あり、%s", (_, fields, label) => {
  expect(labelOf(timed("a", "2024-05-03T09:00:00", fields))).toBe(label);
});

test.each<[string, string, string, string]>([
  ["1 日", "2024-05-03T00:00:00", "P1D", "終日"],
  ["P2D", "2024-05-03T00:00:00", "P2D", "終日 (5/4 まで)"],
  ["P1W", "2024-05-03T00:00:00", "P1W", "終日 (5/9 まで)"],
  ["年をまたぐ P3D", "2024-12-30T00:00:00", "P3D", "終日 (1/1 まで)"],
])("timeLabel: 日付だけ、%s", (_, start, duration, label) => {
  expect(labelOf(dated("a", start, duration))).toBe(label);
});

test.each([
  ["2024-04-29", "4/29 (月)"],
  ["2024-04-30", "4/30 (火)"],
  ["2024-05-01", "5/1 (水)"],
  ["2024-05-02", "5/2 (木)"],
  ["2024-05-03", "5/3 (金)"],
  ["2024-05-04", "5/4 (土)"],
  ["2024-05-05", "5/5 (日)"],
])("dayLabel: %s は %s", (date, label) => {
  expect(dayLabel(Temporal.PlainDate.from(date))).toBe(label);
});

test("KIND_LABELS", () => {
  expect(KIND_LABELS).toEqual({
    move: "移動",
    stay: "滞在",
    checkpoint: "通過",
    day: "日程",
    task: "やること",
  });
});

test("toTimelineDays: 入力が日付の逆順でも日の昇順に並ぶ", () => {
  const days = toTimelineDays(
    itemsOf(
      timed("c", "2024-05-05T09:00:00"),
      timed("b", "2024-05-04T09:00:00"),
      timed("a", "2024-05-03T09:00:00"),
    ),
  );
  expect(days.map((day) => day.date.toString())).toEqual([
    "2024-05-03",
    "2024-05-04",
    "2024-05-05",
  ]);
  expect(days.map((day) => day.label)).toEqual([
    "5/3 (金)",
    "5/4 (土)",
    "5/5 (日)",
  ]);
});

test("toTimelineDays: 日の中は日付だけが先、時刻の昇順、同時刻は入力順", () => {
  const [day] = toTimelineDays(
    itemsOf(
      timed("late", "2024-05-03T15:00:00"),
      timed("same1", "2024-05-03T09:00:00"),
      dated("all", "2024-05-03T00:00:00"),
      timed("same2", "2024-05-03T09:00:00"),
      timed("early", "2024-05-03T08:00:00"),
      dated("all2", "2024-05-03T00:00:00"),
    ),
  );
  expect(day?.rows.map((row) => row.item.uid)).toEqual([
    "all",
    "all2",
    "early",
    "same1",
    "same2",
    "late",
  ]);
  expect(day?.rows.map((row) => row.label)).toEqual([
    "終日",
    "終日",
    "08:00",
    "09:00",
    "09:00",
    "15:00",
  ]);
});

test("toTimelineDays: 複数日の Event は開始日にだけ出る", () => {
  const days = toTimelineDays(
    itemsOf(dated("trip", "2024-05-03T00:00:00", "P3D")),
  );
  expect(days).toHaveLength(1);
  expect(days[0]?.rows[0]?.label).toBe("終日 (5/5 まで)");
});

test("toTimelineDays: colorIndex は 7 日目で 0 に戻る", () => {
  const entries = Array.from({ length: 7 }, (_, index) =>
    timed(`e${index}`, `2024-05-0${index + 1}T09:00:00`),
  );
  expect(
    toTimelineDays(itemsOf(...entries)).map((day) => day.colorIndex),
  ).toEqual([0, 1, 2, 3, 4, 5, 0]);
});

test("toTimelineDays: pin は座標のある行だけに表示順で 1 から振り、日をまたいで続く", () => {
  const days = toTimelineDays(
    itemsOf(
      timed("d2-pin", "2024-05-04T09:00:00", withPosition),
      timed("d1-late-pin", "2024-05-03T12:00:00", withPosition),
      timed("d1-none", "2024-05-03T10:00:00"),
      timed("d1-early-pin", "2024-05-03T08:00:00", withPosition),
      timed("d1-name-only", "2024-05-03T11:00:00", {
        locations: { a: { name: "名前だけ" } },
      }),
    ),
  );
  expect(
    days.map((day) => day.rows.map((row) => [row.item.uid, row.pin])),
  ).toEqual([
    [
      ["d1-early-pin", 1],
      ["d1-none", undefined],
      ["d1-name-only", undefined],
      ["d1-late-pin", 2],
    ],
    [["d2-pin", 3]],
  ]);
});

test("toTimelineDays: 空の入力は空配列", () => {
  expect(toTimelineDays([])).toEqual([]);
});

test("toTimelineDays: 入力を書き換えない", () => {
  const items = itemsOf(
    timed("b", "2024-05-04T09:00:00"),
    dated("a", "2024-05-03T00:00:00"),
    timed("c", "2024-05-03T08:00:00"),
  );
  const describe = (list: ItineraryItem[]) =>
    list.map((item) => `${item.uid} ${item.time.start.toString()}`);
  const before = describe(items);
  toTimelineDays(items);
  expect(describe(items)).toEqual(before);
});

test("toPins: 座標のある行だけを表示順に並べ、pin は toTimelineDays と一致する", () => {
  const days = toTimelineDays(
    itemsOf(
      timed("d2-pin", "2024-05-04T09:00:00", withPosition),
      timed("d1-none", "2024-05-03T10:00:00"),
      timed("d1-name-only", "2024-05-03T11:00:00", {
        locations: { a: { name: "名前だけ" } },
      }),
      timed("d1-pin", "2024-05-03T08:00:00", withPosition),
    ),
  );
  const pins = toPins(days);
  expect(pins.map((pin) => pin.pin)).toEqual([1, 2]);
  expect(pins.map((pin) => pin.title)).toEqual(["d1-pin", "d2-pin"]);
});

test("toPins: colorIndex・label・座標・locationName を行から引く", () => {
  const pins = toPins(
    toTimelineDays(
      itemsOf(
        timed("a", "2024-05-03T09:00:00", {
          duration: "PT1H",
          ...withPosition,
        }),
        timed("b", "2024-05-04T10:30:00", {
          locations: { a: { name: "分岐", coordinates: "geo:35.6,139.0" } },
        }),
      ),
    ),
  );
  expect(pins).toEqual([
    {
      pin: 1,
      colorIndex: 0,
      latitude: 35.6,
      longitude: 139,
      title: "a",
      label: "09:00–10:00",
      locationName: "地点",
    },
    {
      pin: 2,
      colorIndex: 1,
      latitude: 35.6,
      longitude: 139,
      title: "b",
      label: "10:30",
      locationName: "分岐",
    },
  ]);
});

test("toPins: 空配列", () => {
  expect(toPins([])).toEqual([]);
});

test("型: toTimelineDays", () => {
  expectTypeOf(toTimelineDays).parameter(0).toEqualTypeOf<ItineraryItem[]>();
  expectTypeOf(toTimelineDays)
    .returns.items.toHaveProperty("colorIndex")
    .toEqualTypeOf<number>();
});
