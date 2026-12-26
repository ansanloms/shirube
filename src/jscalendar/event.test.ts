import * as v from "valibot";
import { expect, expectTypeOf, test } from "vitest";
import {
  type Event,
  EventSchema,
  type GroupEntryEvent,
  GroupEntryEventSchema,
} from "./event.ts";

const label = (value: unknown): string => {
  const text = JSON.stringify(value) ?? String(value);
  return text.length > 60
    ? `${text.slice(0, 30)}... (${text.length} 文字)`
    : text;
};

const defineCases = (
  name: string,
  schema: v.GenericSchema,
  accepted: readonly unknown[],
  rejected: readonly unknown[],
): void => {
  for (const value of accepted) {
    test(`${name}: ${label(value)} を通す`, () => {
      expect(v.safeParse(schema, value).success).toBe(true);
    });
  }
  for (const value of rejected) {
    test(`${name}: ${label(value)} を通さない`, () => {
      expect(v.safeParse(schema, value).success).toBe(false);
    });
  }
};

// draft 5.3 以降の例が省略している必須プロパティ ("..." の位置)
const base = {
  "@type": "Event",
  version: "2.0",
  uid: "a8df6573-0474-496d-8496-033ad45d7fea",
  updated: "2020-01-02T18:23:04Z",
};

// draft 5.2 の entries の中の Event
const entry = {
  "@type": "Event",
  uid: "a8df6573-0474-496d-8496-033ad45d7fea",
  updated: "2020-01-02T18:23:04Z",
  title: "Some event",
  start: "2020-01-15T13:00:00",
  timeZone: "America/New_York",
  duration: "PT1H",
};

const location = { name: "Room" };
const link = { href: "https://example.com/a.png" };
const withoutKey = (key: string): Record<string, unknown> => {
  const copy: Record<string, unknown> = {
    ...base,
    start: "2020-01-15T13:00:00",
  };
  delete copy[key];
  return copy;
};

// draft 5.1 から 5.9
defineCases(
  "EventSchema の draft 5 章の例",
  EventSchema,
  [
    // draft 5.1
    {
      "@type": "Event",
      version: "2.0",
      uid: "a8df6573-0474-496d-8496-033ad45d7fea",
      updated: "2020-01-02T18:23:04Z",
      title: "Some event",
      start: "2020-01-15T13:00:00",
      timeZone: "America/New_York",
      duration: "PT1H",
    },
    // draft 5.3 (@type・version・uid・updated を補う)
    {
      ...base,
      title: "April Fool's Day",
      showWithoutTime: true,
      start: "1900-04-01T00:00:00",
      duration: "P1D",
      recurrenceRule: { frequency: "yearly" },
    },
    // draft 5.4 (同上)
    {
      ...base,
      title: "Flight XY51 to Tokyo",
      start: "2020-04-01T09:00:00",
      timeZone: "Europe/Berlin",
      endTimeZone: "Asia/Tokyo",
      duration: "PT10H30M",
      mainLocationId: "1",
      locations: {
        "1": { name: "Frankfurt Airport (FRA)" },
        "2": { name: "Narita International Airport (NRT)" },
      },
    },
    // draft 5.5 (同上)
    {
      ...base,
      title: "Yoga",
      start: "2020-01-01T07:00:00",
      duration: "PT30M",
      recurrenceRule: { frequency: "daily" },
    },
    // draft 5.6 (同上)
    {
      ...base,
      title: "Live from Music Bowl: The Band",
      description: "Go see the biggest music event ever!",
      locale: "en",
      start: "2020-07-04T17:00:00",
      timeZone: "America/New_York",
      duration: "PT3H",
      mainLocationId: "c0503d30-8c50-4372-87b5-7657e8e0fedd",
      locations: {
        "c0503d30-8c50-4372-87b5-7657e8e0fedd": {
          name: "The Music Bowl, Central Park, New York",
          coordinates: "geo:40.7829,-73.9654",
        },
        "ee42e41e-1046-4489-9760-c0b85f0dc176": {
          name: "BAZ Parking, 9 West 57th Street, New York",
          coordinates: "geo:40.7637,-73.9748",
          locationTypes: { parking: true },
        },
      },
      virtualLocations: {
        vloc1: {
          name: "Free live Stream from Music Bowl",
          uri: "https://stream.example.com/the_band_2020",
        },
      },
    },
    // draft 5.7 (同上)
    {
      ...base,
      title: "Calculus I",
      start: "2020-01-08T09:00:00",
      timeZone: "Europe/London",
      duration: "PT1H30M",
      locations: { mlab: { name: "Math Lab I, Department of Mathematics" } },
      recurrenceRule: { frequency: "weekly", until: "2020-06-24T09:00:00" },
      recurrenceOverrides: {
        "2020-01-07T14:00:00": {
          title: "Introduction to Calculus I (optional)",
        },
        "2020-04-01T09:00:00": { excluded: true },
        "2020-06-24T09:00:00": {
          title: "Calculus I Exam",
          start: "2020-06-24T10:00:00",
          duration: "PT2H",
          locations: { auditorium: { name: "Big Auditorium, Other Road" } },
        },
      },
    },
    // draft 5.8 の 1 つ目 (@type・version・updated を補う)
    {
      ...base,
      uid: "715ed4c5-3cf5-427f-927c-db40cdd63894",
      relatedTo: {
        "32859916-af7a-4599-82ed-32a4315b4fe7": { relation: { next: true } },
      },
      title: "Departmental meeting",
      start: "2025-01-07T14:00:00",
      timeZone: "Australia/Melbourne",
      duration: "PT1H",
      locations: { room: { name: "Room 101" } },
      recurrenceRule: { frequency: "weekly", until: "2025-02-25T14:00:00" },
    },
    // draft 5.8 の 2 つ目 (同上)
    {
      ...base,
      uid: "32859916-af7a-4599-82ed-32a4315b4fe7",
      relatedTo: {
        "715ed4c5-3cf5-427f-927c-db40cdd63894": { relation: { first: true } },
      },
      title: "Departmental meeting",
      start: "2025-03-05T15:00:00",
      timeZone: "Australia/Melbourne",
      duration: "PT1H",
      locations: { room: { name: "Room 202" } },
      recurrenceRule: { frequency: "weekly" },
    },
    // draft 5.9 (@type・version・uid・updated を補う)
    {
      ...base,
      title: "FooBar team meeting",
      start: "2020-01-08T09:00:00",
      timeZone: "Africa/Johannesburg",
      duration: "PT1H",
      virtualLocations: {
        "0": {
          name: "ChatMe meeting room",
          uri: "https://chatme.example.com?id=1234567&pw=a8a24627b63d",
        },
      },
      recurrenceRule: { frequency: "weekly" },
      organizerCalendarAddress:
        "mailto:f245f875-7f63-4a5e-a2c8@schedule.example.com",
      participants: {
        dG9tQGZvb2Jhci5xlLmNvbQ: {
          name: "Tom Tool",
          email: "tom@foobar.example.com",
          calendarAddress: "mailto:tom@calendar.example.com",
          participationStatus: "accepted",
        },
        em9lQGZvb2GFtcGxlLmNvbQ: {
          name: "Zoe Zelda",
          calendarAddress: "mailto:zoe@foobar.example.com",
          participationStatus: "accepted",
          role: "chair",
          isOwner: true,
        },
      },
      recurrenceOverrides: {
        "2020-03-04T09:00:00": {
          "participants/dG9tQGZvb2Jhci5xlLmNvbQ/participationStatus":
            "declined",
        },
      },
    },
  ],
  [],
);

// draft 5.2
defineCases(
  "GroupEntryEventSchema の draft 5.2 の例",
  GroupEntryEventSchema,
  [entry],
  [],
);
test("EventSchema: draft 5.2 の entries の中の Event は version が無いので通さない", () => {
  expect(v.safeParse(EventSchema, entry).success).toBe(false);
});

const withStart = { ...base, start: "2020-01-15T13:00:00" };

// draft 2.2・3.1・3.2・3.6・4.1
defineCases(
  "EventSchema",
  EventSchema,
  [
    withStart,
    { ...withStart, created: "2020-01-01T00:00:00Z" },
    { ...withStart, sequence: 0 },
    { ...withStart, relatedTo: {} },
    { ...withStart, relatedTo: { "any key": {} } },
    { ...withStart, relatedTo: { x: { relation: { next: true } } } },
    { ...withStart, title: "" },
    { ...withStart, description: "x" },
    { ...withStart, descriptionContentType: "text/html" },
    { ...withStart, showWithoutTime: false },
    { ...withStart, locations: { a: location } },
    { ...withStart, locations: { a: location }, mainLocationId: "a" },
    { ...withStart, locations: { a: { name: "" } }, mainLocationId: "a" },
    {
      ...withStart,
      locations: { a: location, b: { coordinates: "geo:1,2" } },
      mainLocationId: "a",
    },
    { ...withStart, links: { a: link } },
    { ...withStart, keywords: { a: true } },
    {
      ...withStart,
      categories: { "http://example.com/categories/music/r-b": true },
    },
    { ...withStart, timeZone: "Asia/Tokyo" },
    { ...withStart, timeZone: "Asia/Tokyo", endTimeZone: "Europe/Berlin" },
    { ...withStart, duration: "PT0S" },
    // draft 4.1: method があれば start は不要
    { ...base, method: "request" },
    { ...base, method: "request", start: "2020-01-15T13:00:00" },
    { ...base, method: "" },
    { ...withStart, method: "request" },
    // 検査しないプロパティとベンダー拡張
    {
      ...withStart,
      recurrenceRule: 1,
      participants: [],
      alerts: "x",
      priority: "high",
    },
    { ...withStart, "example.com:foo": 1 },
    { ...withStart, constructor: 1 },
  ],
  [
    null,
    "Event",
    [],
    [withStart],
    {},
    withoutKey("@type"),
    withoutKey("version"),
    withoutKey("uid"),
    withoutKey("updated"),
    { ...withStart, "@type": "Group" },
    { ...withStart, "@type": "event" },
    { ...withStart, version: "1.0" },
    { ...withStart, version: "2.1" },
    { ...withStart, version: 2 },
    { ...withStart, uid: 1 },
    { ...withStart, updated: "2020-01-02T18:23:04" },
    { ...withStart, created: "2020-01-01" },
    { ...withStart, sequence: -1 },
    { ...withStart, sequence: 1.5 },
    { ...withStart, relatedTo: [] },
    { ...withStart, relatedTo: { a: 1 } },
    { ...withStart, relatedTo: { a: { "@type": "Link" } } },
    { ...withStart, title: 1 },
    { ...withStart, title: null },
    { ...withStart, description: 1 },
    { ...withStart, descriptionContentType: 1 },
    { ...withStart, showWithoutTime: "true" },
    { ...withStart, locations: [] },
    { ...withStart, locations: { a: {} } },
    { ...withStart, locations: { "a b": location } },
    { ...withStart, mainLocationId: "a" },
    { ...withStart, locations: { a: location }, mainLocationId: "b" },
    { ...withStart, locations: { a: location }, mainLocationId: "constructor" },
    {
      ...withStart,
      locations: { a: { locationTypes: {} } },
      mainLocationId: "a",
    },
    {
      ...withStart,
      locations: { a: { coordinates: "geo:1,2" } },
      mainLocationId: "a",
    },
    { ...withStart, locations: { a: location }, mainLocationId: "a b" },
    { ...withStart, links: { a: {} } },
    { ...withStart, keywords: { a: false } },
    { ...withStart, categories: [] },
    // draft 4.1
    { ...base },
    { ...base, method: null },
    { ...base, method: 1 },
    { ...withStart, method: 1 },
    { ...base, start: null },
    { ...base, start: "2020-01-15" },
    { ...withStart, start: "2020-01-15T13:00:00Z" },
    { ...withStart, timeZone: null },
    { ...withStart, timeZone: "Not/AZone" },
    { ...withStart, endTimeZone: "Europe/Berlin" },
    { ...withStart, endTimeZone: "Europe/Berlin", timeZone: null },
    { ...withStart, timeZone: "Asia/Tokyo", endTimeZone: "Not/AZone" },
    { ...withStart, duration: "1H" },
    { ...withStart, duration: 60 },
  ],
);

// draft 3.1.2
defineCases(
  "GroupEntryEventSchema",
  GroupEntryEventSchema,
  [
    { ...entry, "example.com:foo": 1 },
    { ...entry, recurrenceRule: { frequency: "daily" } },
    {
      "@type": "Event",
      uid: "u",
      updated: "2020-01-02T18:23:04Z",
      method: "request",
    },
    { "@type": "Event", uid: "u", updated: "2020-01-02T18:23:04Z", method: "" },
  ],
  [
    { ...entry, version: "2.0" },
    { ...entry, version: "1.0" },
    { ...entry, version: undefined },
    { ...entry, version: null },
    { ...base, start: "2020-01-15T13:00:00" },
    { "@type": "Event", uid: "u", updated: "2020-01-02T18:23:04Z" },
    {
      "@type": "Event",
      uid: "u",
      updated: "2020-01-02T18:23:04Z",
      method: null,
    },
    { "@type": "Event", uid: "u", updated: "2020-01-02T18:23:04Z", method: 1 },
    { ...entry, "@type": "Group" },
    { ...entry, uid: undefined },
    { ...entry, endTimeZone: "Asia/Tokyo", timeZone: undefined },
    { ...entry, locations: { a: location }, mainLocationId: "b" },
    [entry],
    null,
  ],
);

test("EventSchema: 検査しないプロパティとベンダー拡張は出力に残る", () => {
  const input = {
    ...withStart,
    recurrenceRule: { frequency: "daily" },
    "example.com:foo": 1,
  };
  const result = v.safeParse(EventSchema, input);
  expect(result.success).toBe(true);
  expect(result.output).toEqual(input);
});

test("EventSchema: 既定値を出力に補わない", () => {
  const result = v.safeParse(EventSchema, withStart);
  expect(result.output).toEqual(withStart);
});

test("EventSchema: mainLocationId は locations に自身のキー constructor があれば通す", () => {
  const accepted = JSON.parse(
    '{"@type":"Event","version":"2.0","uid":"u","updated":"2020-01-02T18:23:04Z",' +
      '"start":"2020-01-15T13:00:00","mainLocationId":"constructor",' +
      '"locations":{"constructor":{"name":"x"}}}',
  );
  expect(v.safeParse(EventSchema, accepted).success).toBe(true);
  const rejected = JSON.parse(
    '{"@type":"Event","version":"2.0","uid":"u","updated":"2020-01-02T18:23:04Z",' +
      '"start":"2020-01-15T13:00:00","mainLocationId":"constructor",' +
      '"locations":{"a":{"name":"x"}}}',
  );
  expect(v.safeParse(EventSchema, rejected).success).toBe(false);
});

test("EventSchema: relatedTo のキー constructor・__proto__ も値を検査する", () => {
  const accepted = JSON.parse(
    `{"relatedTo":{"constructor":{},"__proto__":{}}}`,
  );
  expect(v.safeParse(EventSchema, { ...withStart, ...accepted }).success).toBe(
    true,
  );
  const rejected = JSON.parse('{"relatedTo":{"constructor":1}}');
  expect(v.safeParse(EventSchema, { ...withStart, ...rejected }).success).toBe(
    false,
  );
});

const paths = (
  schema: v.GenericSchema,
  value: unknown,
): (string | undefined)[] =>
  (v.safeParse(schema, value).issues ?? []).map(
    (issue) => v.getDotPath(issue) ?? undefined,
  );

test("EventSchema: プロパティ同士の検査の issue の path は対象のプロパティを指す", () => {
  expect(paths(EventSchema, { ...withStart, mainLocationId: "a" })).toEqual([
    "mainLocationId",
  ]);
  expect(
    paths(EventSchema, {
      ...withStart,
      locations: { a: { coordinates: "geo:1,2" } },
      mainLocationId: "a",
    }),
  ).toEqual(["mainLocationId"]);
  expect(
    paths(EventSchema, { ...withStart, endTimeZone: "Asia/Tokyo" }),
  ).toEqual(["endTimeZone"]);
  expect(paths(EventSchema, base)).toEqual(["start"]);
});

test("EventSchema: method の issue の path は method を指す", () => {
  expect(paths(EventSchema, { ...base, method: null })).toEqual(["method"]);
  expect(paths(EventSchema, { ...base, method: 1 })).toEqual(["method"]);
  expect(paths(EventSchema, { ...withStart, method: 1 })).toEqual(["method"]);
});

test("GroupEntryEventSchema: version の issue の path は version を指す", () => {
  expect(paths(GroupEntryEventSchema, { ...entry, version: "2.0" })).toEqual([
    "version",
  ]);
  expect(
    paths(GroupEntryEventSchema, { ...entry, version: undefined }),
  ).toEqual(["version"]);
});

test("EventSchema: ほかのプロパティの誤りがあってもプロパティ同士の検査の issue が出る", () => {
  const { uid: _uid, ...withoutUid } = withStart;
  expect(
    paths(EventSchema, {
      ...withoutUid,
      timeZone: undefined,
      endTimeZone: "Asia/Tokyo",
    }),
  ).toEqual(expect.arrayContaining(["uid", "endTimeZone"]));
  expect(
    paths(EventSchema, {
      ...withStart,
      uid: 1,
      locations: { a: location },
      mainLocationId: "zz",
    }),
  ).toEqual(expect.arrayContaining(["uid", "mainLocationId"]));
  expect(paths(EventSchema, { ...base, title: 1 })).toEqual(
    expect.arrayContaining(["title", "start"]),
  );
});

test("GroupEntryEventSchema: ほかのプロパティの誤りがあっても version の issue が出る", () => {
  const { uid: _uid, ...withoutUid } = entry;
  expect(
    paths(GroupEntryEventSchema, { ...withoutUid, version: "2.0" }),
  ).toEqual(expect.arrayContaining(["uid", "version"]));
});

test("Event・GroupEntryEvent の型は looseObject の定義どおりになる", () => {
  expectTypeOf<Event["uid"]>().toEqualTypeOf<string>();
  expectTypeOf<Event["version"]>().toEqualTypeOf<"2.0">();
  expectTypeOf<Event["start"]>().toEqualTypeOf<string | undefined>();
  expectTypeOf<Event["method"]>().toEqualTypeOf<string | undefined>();
  expectTypeOf<Event["title"]>().toEqualTypeOf<string | undefined>();
  expectTypeOf<GroupEntryEvent["uid"]>().toEqualTypeOf<string>();
});
