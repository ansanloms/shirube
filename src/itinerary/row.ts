// 1 行 (parseJsCalendar の rows[i]) だけから決まる、時刻表の行の組み立てと警告。
import type { JsonRow } from "./jscalendar.ts";
import { kindOf, min } from "./schema.ts";

type Limit = {
  key: "cutoff" | "deadline";
  time: string;
  action: string | null;
  slack: number | null;
};

export type Row = {
  head: string;
  text: string;
  suffix: string;
  date: string;
  // 終了の日付。日付だけの行は、パーサが終了を翌日の 0 時で返すので、最後の日の翌日になる。
  endDate: string;
  from: string;
  to: string;
  dateOnly: boolean;
  multi: boolean;
  kind: string | undefined;
  tags: string[];
  limits: Limit[];
  proposed: string | null;
  unverified: boolean;
  location: string | null;
  geo: { lat: number; lon: number } | null;
  hike: boolean;
};

function buildHead(raw: JsonRow): string {
  const { dateOnly, multi, date, endDate, from: f, to: t } = raw;
  if (dateOnly) {
    return `${multi ? "(複数日)" : "(終日)  "}   `;
  }
  const span =
    date !== endDate || f !== t
      ? "-" + (endDate !== date ? endDate.slice(5) + " " : "") + t
      : "      ";
  return `${f}${span} `;
}

// cutoff・deadline から limits と suffix の断片を作る。lineShown は、線の情報が suffix に出たか。
function buildLimits(raw: JsonRow): {
  limits: Limit[];
  suffix: string;
  lineShown: boolean;
  warns: string[];
} {
  const { text, tags, from: f, to: t, dateOnly, isRange } = raw;
  const warns: string[] = [];
  let suffix = "";
  let lineShown = false;
  const limits: Limit[] = [];
  const latest = tags.includes("latest");
  const found = [
    ["cutoff", raw.cutoff],
    ["deadline", raw.deadline === null ? null : { time: raw.deadline, action: null }],
  ] as const;
  for (const [key, lim] of found) {
    if (!lim) {
      continue;
    }
    if (key === "cutoff" && lim.action?.startsWith("未定")) {
      warns.push(`cutoff の行動が未定: ${text}`);
    }
    if (dateOnly) {
      continue;
    }
    const at = key === "deadline" && isRange && raw.endDate === raw.date ? t : f;
    const m = min(lim.time) - min(at);
    lineShown = true;
    if (latest && key === "deadline") {
      warns.push(`deadline の行に計画の時刻が無い (#latest): ${text}`);
    }
    if (latest) {
      suffix += `  [${key} ${lim.time} 線のみ]`;
      limits.push({ key, time: lim.time, action: lim.action, slack: null });
    } else {
      suffix += `  [${key} ${lim.time} 余裕 ${m} 分]`;
      limits.push({ key, time: lim.time, action: lim.action, slack: m });
      if (m < 0) {
        warns.push(`計画が ${key} を越えている (${m} 分): ${text}`);
      }
      if (m === 0) {
        warns.push(`計画の時刻が ${key} と同じ。線だけなら #latest を付ける: ${text}`);
      }
    }
  }
  return { limits, suffix, lineShown, warns };
}

// 1 行の JsonRow から Row と警告を作る。
export function buildRow(raw: JsonRow): { row: Row; warns: string[] } {
  const { text, tags, date, endDate, from, to, dateOnly, multi } = raw;
  const head = buildHead(raw);
  const { limits, lineShown, warns, ...lim } = buildLimits(raw);
  let suffix = lim.suffix;

  const hike = tags.includes("hike");
  const unverified = tags.includes("unverified");
  if (unverified) {
    suffix += "  [未確認]";
  }
  if (tags.includes("latest") && !lineShown) {
    suffix += "  [線]";
  }
  if (raw.listCount) {
    suffix += `  [リスト ${raw.listCount}]`;
  }

  return {
    row: {
      head,
      text,
      suffix,
      date,
      endDate,
      from,
      to,
      dateOnly,
      multi,
      kind: kindOf(tags),
      tags,
      limits,
      proposed: raw.proposed?.trim() || null,
      unverified,
      location: raw.location?.trim() || null,
      geo: raw.geo,
      hike,
    },
    warns,
  };
}
