// 行程の JSON (JSCalendar 2.0 の Group と Event) のスキーマと、JSON の文字列から行を読む関数。
// 仕様は draft-ietf-calext-jscalendarbis-25。
// スキーマに無いプロパティは落とさず通す (looseObject)。
// エラーの文言は parseJsCalendar() が `entries[i] (title): ` を付けて errs に入れる。valibot の既定の文言は使わない。
import * as v from "valibot";

const UTC_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const LOCAL_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/;
// draft 1.5.6 の Duration。P だけ・PT だけは通さない。
const DURATION = /^P(?!$)(?:\d+W|(?:\d+D)?(?:T(?=\d)(?:\d+H)?(?:\d+M)?(?:\d+S)?)?)$/;
// 日付だけの Event の duration。日数か週数で、0 は通さない。
const DATE_ONLY_DURATION = /^P(?:[1-9]\d*D|[1-9]\d*W)$/;
const ID = /^[A-Za-z0-9_-]+$/;
const HM = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const GEO_URI = /^geo:(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/;

// 形に合った文字列が実在する日時か。2026-02-31 や T24:00:00 を通さない。
// 末尾の Z の有無は見ない (形は UTC_DATE_TIME / LOCAL_DATE_TIME が検査する)。
const isRealDateTime = (s: string): boolean => {
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/);
  if (!m) {
    return false;
  }
  const [y, mo, d, h, mi, sec] = m.slice(1).map(Number);
  if (h > 23 || mi > 59 || sec > 59) {
    return false;
  }
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
};

// Intl が読める名前か。JST や綴りの誤りは RangeError になる。
const isTimeZone = (s: string): boolean => {
  try {
    new Intl.DateTimeFormat(undefined, { timeZone: s });
    return true;
  } catch {
    return false;
  }
};

const nonEmpty = (name: string) =>
  v.pipe(v.string(`${name} が文字列でない`), v.minLength(1, `${name} が空`));

const keywords = v.optional(
  v.record(
    v.string(),
    v.literal(true, "keywords の値が true でない"),
    "keywords がオブジェクトでない",
  ),
);

const parseCoordinates = (s: string): { lat: number; lon: number } | null => {
  const m = s.match(GEO_URI);
  if (!m) {
    return null;
  }
  const lat = Number(m[1]);
  const lon = Number(m[2]);
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
};

export const LocationSchema = v.looseObject({
  "@type": v.literal("Location", '@type が "Location" でない'),
  name: v.optional(v.string("locations の name が文字列でない")),
  coordinates: v.optional(
    v.pipe(
      v.string("locations の coordinates が文字列でない"),
      v.check(
        (s) => parseCoordinates(s) !== null,
        "locations の coordinates が geo:緯度,経度 の形でないか範囲外 (緯度 ±90、経度 ±180)",
      ),
    ),
  ),
});

export const LinkSchema = v.looseObject({
  "@type": v.literal("Link", '@type が "Link" でない'),
  href: v.string("links の href が文字列でない"),
  title: v.optional(v.string("links の title が文字列でない")),
});

const idRecord = <T extends v.GenericSchema>(name: string, value: T) =>
  v.optional(
    v.record(
      v.pipe(v.string(), v.regex(ID, `${name} のキーが Id の形 ([A-Za-z0-9_-]+) でない`)),
      value,
      `${name} がオブジェクトでない`,
    ),
  );

export const EventSchema = v.pipe(
  v.looseObject({
    "@type": v.literal("Event", '@type が "Event" でない'),
    uid: nonEmpty("uid"),
    updated: v.optional(
      v.pipe(
        v.string("updated が文字列でない"),
        v.regex(UTC_DATE_TIME, "updated が YYYY-MM-DDTHH:MM:SSZ の形でない"),
        v.check(isRealDateTime, "updated が実在しない日時"),
      ),
    ),
    title: nonEmpty("title"),
    start: v.pipe(
      v.string("start が文字列でない"),
      v.regex(LOCAL_DATE_TIME, "start が YYYY-MM-DDTHH:MM:SS の形でない"),
      v.check(isRealDateTime, "start が実在しない日時"),
    ),
    timeZone: v.pipe(
      nonEmpty("timeZone"),
      v.check(isTimeZone, "timeZone が IANA の名前でない (Asia/Tokyo の形で書く)"),
    ),
    duration: v.optional(
      v.pipe(
        v.string("duration が文字列でない"),
        v.regex(DURATION, "duration が ISO 8601 の長さの形でない"),
      ),
    ),
    showWithoutTime: v.optional(v.boolean("showWithoutTime が boolean でない")),
    keywords,
    description: v.optional(v.string("description が文字列でない")),
    locations: idRecord("locations", LocationSchema),
    mainLocationId: v.optional(v.string("mainLocationId が文字列でない")),
    links: idRecord("links", LinkSchema),
    "ansanloms.org:cutoff": v.optional(
      v.object(
        {
          time: v.pipe(
            v.string("cutoff の time が文字列でない"),
            v.regex(HM, "cutoff の time が HH:MM の形でない"),
          ),
          action: v.nullable(v.string("cutoff の action が文字列でも null でもない")),
        },
        "cutoff がオブジェクトでない",
      ),
    ),
    "ansanloms.org:deadline": v.optional(
      v.pipe(v.string("deadline が文字列でない"), v.regex(HM, "deadline が HH:MM の形でない")),
    ),
    "ansanloms.org:proposed": v.optional(v.string("proposed が文字列でない")),
  }),
  v.check(
    (e) =>
      e.mainLocationId === undefined ||
      (e.locations !== undefined && e.mainLocationId in e.locations),
    "mainLocationId が locations のキーにない",
  ),
  v.check(
    (e) => e.showWithoutTime !== true || e.start.endsWith("T00:00:00"),
    "showWithoutTime が true のときは start を T00:00:00 で書く",
  ),
  v.check(
    (e) =>
      e.showWithoutTime !== true ||
      (e.duration !== undefined && DATE_ONLY_DURATION.test(e.duration)),
    "showWithoutTime が true のときは duration を PnD (n は 1 以上) か PnW の形で書く",
  ),
);

export const GroupSchema = v.looseObject({
  "@type": v.literal("Group", '@type が "Group" でない'),
  version: v.literal("2.0", 'version が "2.0" でない'),
  uid: nonEmpty("uid"),
  updated: v.optional(
    v.pipe(
      v.string("updated が文字列でない"),
      v.regex(UTC_DATE_TIME, "updated が YYYY-MM-DDTHH:MM:SSZ の形でない"),
      v.check(isRealDateTime, "updated が実在しない日時"),
    ),
  ),
  title: nonEmpty("title"),
  keywords,
  entries: v.pipe(v.array(EventSchema, "entries が配列でない"), v.minLength(1, "entries が空")),
});

export type Location = v.InferOutput<typeof LocationSchema>;
export type Link = v.InferOutput<typeof LinkSchema>;
export type Event = v.InferOutput<typeof EventSchema>;
export type Group = v.InferOutput<typeof GroupSchema>;

export type JsonRow = {
  text: string;
  tags: string[];
  date: string;
  from: string;
  // 終了の日付。日付だけの Event は最後の日の翌日になる。
  endDate: string;
  to: string;
  dateOnly: boolean;
  multi: boolean;
  isRange: boolean;
  cutoff: { time: string; action: string | null } | null;
  deadline: string | null;
  proposed: string | null;
  location: string | null;
  geo: { lat: number; lon: number } | null;
  listCount: number;
};

const LIST_LINE = /^(\d+\. |- \[[ x]\] )/;
const MINUTE = 60_000;

// duration を分にする。週は 7 日として数え、秒は切り捨てる。
function durationMinutes(duration: string): number {
  const m = duration.match(/^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?/);
  return (
    Number(m?.[1] ?? 0) * 10080 +
    Number(m?.[2] ?? 0) * 1440 +
    Number(m?.[3] ?? 0) * 60 +
    Number(m?.[4] ?? 0)
  );
}

// 開始を UTC とみなして長さを足す (壁時計)。夏時間は考えない。
function toRow(e: Event): JsonRow {
  const dateOnly = e.showWithoutTime === true;
  const minutes = e.duration === undefined ? 0 : durationMinutes(e.duration);
  const startMs = Date.parse(`${e.start}Z`);
  const end = new Date(startMs + minutes * MINUTE).toISOString();
  const lines = (e.description ?? "").split("\n");
  // mainLocationId が無いときは、name を持つ最初の Location を使う。
  const main =
    e.mainLocationId === undefined
      ? Object.values(e.locations ?? {}).find((loc) => typeof loc.name === "string")
      : e.locations?.[e.mainLocationId];
  let geo: JsonRow["geo"] = null;
  for (const loc of Object.values(e.locations ?? {})) {
    if (typeof loc.coordinates === "string") {
      geo = parseCoordinates(loc.coordinates);
      break;
    }
  }
  return {
    text: e.title,
    tags: Object.keys(e.keywords ?? {}),
    date: e.start.slice(0, 10),
    from: e.start.slice(11, 16),
    endDate: end.slice(0, 10),
    to: e.duration === undefined ? e.start.slice(11, 16) : end.slice(11, 16),
    dateOnly,
    multi: dateOnly && minutes > 1440,
    isRange: !dateOnly && e.duration !== undefined,
    cutoff: e["ansanloms.org:cutoff"] ?? null,
    deadline: e["ansanloms.org:deadline"] ?? null,
    proposed: e["ansanloms.org:proposed"] ?? null,
    location: main?.name ?? null,
    geo,
    listCount: lines.filter((l) => LIST_LINE.test(l)).length,
  };
}

const empty = { title: "", timezone: "", tentative: false };

// JSON の文字列を読む。読めない・形に合わないときは errs に入れて返す (throw しない)。
export function parseJsCalendar(text: string): {
  header: { title: string; timezone: string; tentative: boolean };
  rows: JsonRow[];
  errs: string[];
} {
  const fail = (errs: string[]) => ({ header: empty, rows: [], errs });
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return fail(["JSON として読めない"]);
  }
  const res = v.safeParse(GroupSchema, json);
  if (!res.success) {
    const entries = (json as { entries?: unknown } | null)?.entries;
    return fail(
      res.issues.map((issue) => {
        const keys = (issue.path ?? []).map((p) => p.key);
        if (keys[0] === "entries" && typeof keys[1] === "number") {
          const raw = Array.isArray(entries) ? entries[keys[1]] : undefined;
          const title = typeof raw?.title === "string" ? ` (${raw.title})` : "";
          return `entries[${keys[1]}]${title}: ${issue.message}`;
        }
        return `Group: ${issue.message}`;
      }),
    );
  }
  const g = res.output;
  const errs: string[] = [];
  const seen = new Set<string>();
  g.entries.forEach((e, i) => {
    if (seen.has(e.uid)) {
      errs.push(`entries[${i}] (${e.title}): uid が他の Event と重複している`);
    }
    seen.add(e.uid);
    if (e.timeZone !== g.entries[0].timeZone) {
      errs.push(
        `entries[${i}] (${e.title}): timeZone が最初の Event (${g.entries[0].timeZone}) と違う`,
      );
    }
  });
  if (errs.length > 0) {
    return fail(errs);
  }
  return {
    header: {
      title: g.title,
      timezone: g.entries[0].timeZone,
      tentative: g.keywords?.tentative === true,
    },
    rows: g.entries.map(toRow),
    errs,
  };
}
