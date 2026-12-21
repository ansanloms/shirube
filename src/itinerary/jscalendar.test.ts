// jscalendar.ts の parseJsCalendar() が、スキーマ違反を errs に入れることと、Event を JsonRow に読むことを確かめる。
import { expect, test } from "vitest";
import { parseJsCalendar } from "./jscalendar.ts";

type Obj = Record<string, unknown>;

const event = (over: Obj = {}): Obj => ({
  "@type": "Event",
  uid: "e1",
  title: "山頂",
  start: "2026-10-10T09:00:00",
  timeZone: "Asia/Tokyo",
  ...over,
});

const group = (entries: Obj[] = [event()], over: Obj = {}): Obj => ({
  "@type": "Group",
  version: "2.0",
  uid: "g1",
  title: "テスト山行",
  entries,
  ...over,
});

const read = (g: Obj) => parseJsCalendar(JSON.stringify(g));
const row = (over: Obj) => {
  const r = read(group([event(over)]));
  expect(r.errs).toStrictEqual([]);
  return r.rows[0];
};

test("最小の Group は errs が無い", () => {
  const r = read(group());
  expect(r.errs).toStrictEqual([]);
  expect(r.rows.length).toBe(1);
});

test("updated が無い Group と Event は errs が無い", () => {
  const g = group();
  expect("updated" in g).toBe(false);
  expect("updated" in (g.entries as Obj[])[0]).toBe(false);
  expect(read(g).errs).toStrictEqual([]);
});

test("JSON として読めない文字列は errs に入る", () => {
  const r = parseJsCalendar("{");
  expect(r.errs.length).toBe(1);
  expect(r.rows).toStrictEqual([]);
});

test("スキーマに無いプロパティは通す", () => {
  expect(read(group([event({ priority: 1 })], { color: "red" })).errs).toStrictEqual([]);
});

const bad: [string, Obj, string][] = [
  ["Group の version", group([event()], { version: "1.0" }), "version"],
  ["entries が空", group([]), "entries が空"],
  ["uid の重複", group([event(), event()]), "uid が他の Event と重複"],
  [
    "timeZone の不一致",
    group([event(), event({ uid: "e2", timeZone: "UTC" })]),
    "timeZone が最初の Event",
  ],
  [
    "start の形",
    group([event({ start: "2026-10-10 09:00" })]),
    "entries[0] (山頂): start が YYYY-MM-DDTHH:MM:SS の形でない",
  ],
  [
    "start が実在しない日時",
    group([event({ start: "2026-02-31T99:00:00" })]),
    "entries[0] (山頂): start が実在しない日時",
  ],
  [
    "updated が実在しない日時",
    group([event({ updated: "2026-13-05T16:04:16Z" })]),
    "updated が実在しない日時",
  ],
  [
    "cutoff の time の範囲",
    group([event({ "ansanloms.org:cutoff": { time: "25:00", action: null } })]),
    "cutoff の time",
  ],
  ["deadline の範囲", group([event({ "ansanloms.org:deadline": "99:99" })]), "deadline"],
  [
    "showWithoutTime で start が 0 時でない",
    group([
      event({
        start: "2026-10-10T09:00:00",
        duration: "P1D",
        showWithoutTime: true,
      }),
    ]),
    "entries[0] (山頂): showWithoutTime が true のときは start を T00:00:00 で書く",
  ],
  [
    "showWithoutTime で duration が無い",
    group([event({ start: "2026-10-10T00:00:00", showWithoutTime: true })]),
    "entries[0] (山頂): showWithoutTime が true のときは duration を PnD",
  ],
  [
    "showWithoutTime で duration が日単位でない",
    group([
      event({
        start: "2026-10-10T00:00:00",
        duration: "PT1H",
        showWithoutTime: true,
      }),
    ]),
    "showWithoutTime が true のときは duration を PnD",
  ],
  ["duration の形", group([event({ duration: "1h" })]), "duration"],
  ["keywords の値", group([event({ keywords: { day: false } })]), "keywords の値"],
  [
    "mainLocationId",
    group([
      event({
        mainLocationId: "9",
        locations: { "1": { "@type": "Location", name: "a" } },
      }),
    ]),
    "mainLocationId",
  ],
  [
    "timeZone が IANA の名前でない",
    group([event({ timeZone: "Asia/Tokyoo" })]),
    "entries[0] (山頂): timeZone が IANA の名前でない",
  ],
  [
    "coordinates の形",
    group([
      event({
        locations: { "1": { "@type": "Location", coordinates: "35,139" } },
      }),
    ]),
    "coordinates",
  ],
  [
    "coordinates の範囲",
    group([
      event({
        locations: { "1": { "@type": "Location", coordinates: "geo:91,139" } },
      }),
    ]),
    "coordinates",
  ],
  [
    "cutoff の time",
    group([event({ "ansanloms.org:cutoff": { time: "9:00", action: null } })]),
    "cutoff の time",
  ],
  ["deadline", group([event({ "ansanloms.org:deadline": "夕方" })]), "deadline"],
];

for (const [name, g, expected] of bad) {
  test(`errs: ${name}`, () => {
    const r = read(g);
    expect(
      r.errs.some((e) => e.includes(expected)),
      JSON.stringify(r.errs),
    ).toBe(true);
    expect(r.rows).toStrictEqual([]);
  });
}

test("時点", () => {
  const r = row({});
  expect(r.text).toBe("山頂");
  expect(r.date).toBe("2026-10-10");
  expect(r.endDate).toBe("2026-10-10");
  expect(r.from).toBe("09:00");
  expect(r.to).toBe("09:00");
  expect(r.isRange).toBe(false);
  expect(r.dateOnly).toBe(false);
});

test("範囲", () => {
  const r = row({ duration: "PT1H30M" });
  expect(r.to).toBe("10:30");
  expect(r.endDate).toBe("2026-10-10");
  expect(r.isRange).toBe(true);
});

test("日をまたぐ範囲", () => {
  const r = row({ start: "2026-10-10T23:00:00", duration: "PT7H" });
  expect(r.endDate).toBe("2026-10-11");
  expect(r.to).toBe("06:00");
  expect(row({ duration: "P1DT2H" }).endDate).toBe("2026-10-11");
});

test("日付だけ (1 日)", () => {
  const r = row({
    start: "2026-10-10T00:00:00",
    duration: "P1D",
    showWithoutTime: true,
  });
  expect(r.dateOnly).toBe(true);
  expect(r.multi).toBe(false);
  expect(r.isRange).toBe(false);
  expect(r.from).toBe("00:00");
  expect(r.endDate).toBe("2026-10-11");
});

test("日付だけ (複数日)", () => {
  const r = row({
    start: "2026-10-10T00:00:00",
    duration: "P2D",
    showWithoutTime: true,
  });
  expect(r.multi).toBe(true);
  expect(r.endDate).toBe("2026-10-12");
});

test("週の duration は 7 日として数える", () => {
  const r = row({
    start: "2026-10-10T00:00:00",
    duration: "P2W",
    showWithoutTime: true,
  });
  expect(r.endDate).toBe("2026-10-24");
  expect(r.multi).toBe(true);
});

test("タグは keywords のキーを書かれた順に読む", () => {
  expect(row({ keywords: { move: true, hike: true } }).tags).toStrictEqual(["move", "hike"]);
});

test("場所の名前と座標", () => {
  const r = row({
    mainLocationId: "1",
    locations: {
      "0": { "@type": "Location", name: "別" },
      "1": {
        "@type": "Location",
        name: "山麓駐車場",
        coordinates: "geo:35.6312,139.0354",
      },
    },
  });
  expect(r.location).toBe("山麓駐車場");
  expect(r.geo).toStrictEqual({ lat: 35.6312, lon: 139.0354 });
  const none = row({});
  expect(none.location).toBe(null);
  expect(none.geo).toBe(null);
});

test("mainLocationId が無いときは name を持つ最初の場所を使う", () => {
  const r = row({
    locations: {
      "0": { "@type": "Location", coordinates: "geo:35.6312,139.0354" },
      "1": { "@type": "Location", name: "山麓駐車場" },
      "2": { "@type": "Location", name: "別" },
    },
  });
  expect(r.location).toBe("山麓駐車場");
});

test("cutoff・deadline・proposed", () => {
  const r = row({
    "ansanloms.org:cutoff": { time: "12:00", action: "下山" },
    "ansanloms.org:deadline": "15:00",
    "ansanloms.org:proposed": "バスに変える",
  });
  expect(r.cutoff).toStrictEqual({ time: "12:00", action: "下山" });
  expect(r.deadline).toBe("15:00");
  expect(r.proposed).toBe("バスに変える");
  expect(row({}).cutoff).toBe(null);
});

test("手順の件数はプロパティの行を数えない", () => {
  const r = row({
    description: "note: 備考\n1. 登る\n2. 降りる\n- [ ] 傘\n- [x] 水",
  });
  expect(r.listCount).toBe(4);
});

test("header", () => {
  const r = read(group([event()], { keywords: { tentative: true } }));
  expect(r.header).toStrictEqual({
    title: "テスト山行",
    timezone: "Asia/Tokyo",
    tentative: true,
  });
  expect(read(group()).header.tentative).toBe(false);
});
