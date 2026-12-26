import type { ItineraryKind } from "./event.ts";
import type { ItineraryItem } from "./item.ts";

export type TimelineRow = {
  item: ItineraryItem;
  label: string;
  pin: number | undefined;
};
export type TimelineDay = {
  date: Temporal.PlainDate;
  label: string;
  colorIndex: number;
  rows: TimelineRow[];
};

export const KIND_LABELS: Record<ItineraryKind, string> = {
  move: "移動",
  stay: "滞在",
  checkpoint: "通過",
  day: "日程",
  task: "やること",
};

const WEEKDAYS = ["月", "火", "水", "木", "金", "土", "日"];
const COLOR_COUNT = 6;

const pad = (value: number): string => String(value).padStart(2, "0");

const clock = (value: Temporal.PlainDateTime): string =>
  `${pad(value.hour)}:${pad(value.minute)}`;

const monthDay = (value: Temporal.PlainDate): string =>
  `${value.month}/${value.day}`;

export const timeLabel = (time: ItineraryItem["time"]): string => {
  if (time.type === "date") {
    return time.start.equals(time.end)
      ? "終日"
      : `終日 (${monthDay(time.end)} まで)`;
  }
  const { start, end } = time;
  if (end === undefined) {
    return clock(start);
  }
  if (start.toPlainDate().equals(end.toPlainDate())) {
    return clock(start) === clock(end)
      ? clock(start)
      : `${clock(start)}–${clock(end)}`;
  }
  return `${clock(start)}–${monthDay(end.toPlainDate())} ${clock(end)}`;
};

export const dayLabel = (date: Temporal.PlainDate): string =>
  `${monthDay(date)} (${WEEKDAYS[date.dayOfWeek - 1]})`;

const startOf = ({ time }: ItineraryItem): Temporal.PlainDate =>
  time.type === "date" ? time.start : time.start.toPlainDate();

const compareInDay = (a: ItineraryItem, b: ItineraryItem): number => {
  if (a.time.type === "date" || b.time.type === "date") {
    return Number(b.time.type === "date") - Number(a.time.type === "date");
  }
  return Temporal.PlainDateTime.compare(a.time.start, b.time.start);
};

export const toTimelineDays = (items: ItineraryItem[]): TimelineDay[] => {
  const sorted = items.toSorted(
    (a, b) =>
      Temporal.PlainDate.compare(startOf(a), startOf(b)) || compareInDay(a, b),
  );
  const groups: { date: Temporal.PlainDate; items: ItineraryItem[] }[] = [];
  for (const item of sorted) {
    const date = startOf(item);
    const last = groups.at(-1);
    if (last !== undefined && last.date.equals(date)) {
      last.items.push(item);
    } else {
      groups.push({ date, items: [item] });
    }
  }
  let pin = 0;
  return groups.map(({ date, items: dayItems }, index) => ({
    date,
    label: dayLabel(date),
    colorIndex: index % COLOR_COUNT,
    rows: dayItems.map((item) => ({
      item,
      label: timeLabel(item.time),
      pin: item.location?.position === undefined ? undefined : ++pin,
    })),
  }));
};

export type Pin = {
  pin: number;
  colorIndex: number;
  latitude: number;
  longitude: number;
  title: string;
  label: string;
  locationName: string | undefined;
};

export const toPins = (days: TimelineDay[]): Pin[] =>
  days.flatMap((day) =>
    day.rows.flatMap(({ item, label, pin }) => {
      const position = item.location?.position;
      return pin === undefined || position === undefined
        ? []
        : [
            {
              pin,
              colorIndex: day.colorIndex,
              latitude: position.latitude,
              longitude: position.longitude,
              title: item.title,
              label,
              locationName: item.location?.name,
            },
          ];
    }),
  );
