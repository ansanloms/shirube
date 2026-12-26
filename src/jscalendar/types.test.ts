import * as v from "valibot";
import { expect, test } from "vitest";
import {
  DurationSchema,
  GeoUriSchema,
  IdSchema,
  IntSchema,
  LocalDateTimeSchema,
  parseGeoUri,
  TimeZoneIdSchema,
  UnsignedIntSchema,
  UtcDateTimeSchema,
  VersionSchema,
} from "./types.ts";

const label = (value: unknown): string => {
  const text =
    typeof value === "string" ? JSON.stringify(value) : String(value);
  return text.length > 40
    ? `${text.slice(0, 20)}... (${text.length} 文字)`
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

// draft 1.5.1
defineCases(
  "IdSchema",
  IdSchema,
  [
    "a",
    "Z",
    "0",
    "-",
    "_",
    "AZaz09-_",
    "a8df6573-0474-496d-8496-033ad45d7fea",
    "a".repeat(255),
  ],
  [
    "",
    "a".repeat(256),
    "a b",
    "a.b",
    "a/b",
    "a=",
    "a+b",
    "あ",
    "é",
    "a\n",
    1,
    null,
    undefined,
  ],
);

const utcAccepted = [
  // draft 1.5.4
  "2010-10-10T10:10:10Z",
  // draft 1.5.5
  "2020-11-01T08:30:00Z",
  "2020-10-03T16:30:00Z",
  // draft 5 章
  "2020-01-02T18:23:04Z",
  "2020-01-15T18:00:00Z",
  // ABNF の境界
  "0000-01-01T00:00:00Z",
  "9999-12-31T23:59:59Z",
  "2020-02-29T00:00:00Z",
  "2000-02-29T00:00:00Z",
  "2021-02-28T00:00:00Z",
  "1900-02-28T00:00:00Z",
  "2020-04-30T00:00:00Z",
  "2020-01-31T00:00:00Z",
  "1999-12-31T23:59:60Z",
  "2016-06-30T23:59:60Z",
  "2016-12-31T23:59:60Z",
  "2024-02-29T23:59:60Z",
];

const utcRejected = [
  // draft 1.5.4
  "2010-10-10T10:10:10.0Z",
  "2010-10-10T10:10:10.123Z",
  // 値の範囲
  "2021-02-29T00:00:00Z",
  "1900-02-29T00:00:00Z",
  "2020-02-30T00:00:00Z",
  "2020-04-31T00:00:00Z",
  "2020-00-10T00:00:00Z",
  "2020-13-10T00:00:00Z",
  "2020-01-00T00:00:00Z",
  "2020-01-32T00:00:00Z",
  "2020-01-01T24:00:00Z",
  "2020-01-01T00:60:00Z",
  "2020-01-01T00:00:61Z",
  "2020-01-01T00:00:60Z",
  "2020-06-15T12:34:60Z",
  "2023-02-28T23:58:60Z",
  "2024-02-28T23:59:60Z",
  "2020-06-30T22:59:60Z",
  // 形
  "2010-10-10t10:10:10Z",
  "2010-10-10T10:10:10z",
  "2010-10-10T10:10:10",
  "2010-10-10T10:10:10+00:00",
  "2010-10-10T10:10:10-00:00",
  "2010-10-10 10:10:10Z",
  "2010-10-10T10:10Z",
  "2010-10-10Z",
  "2010-10-10",
  "10-10-10T10:10:10Z",
  "12010-10-10T10:10:10Z",
  "2010-1-10T10:10:10Z",
  "2010-10-10T10:10:10Z\n",
  " 2010-10-10T10:10:10Z",
  "",
  20101010,
  null,
];

defineCases("UtcDateTimeSchema", UtcDateTimeSchema, utcAccepted, utcRejected);

defineCases(
  "LocalDateTimeSchema",
  LocalDateTimeSchema,
  [
    // draft 1.5.5
    "2006-01-02T15:04:05",
    "2020-11-01T01:30:00",
    "2020-10-04T02:30:00",
    // draft 5 章
    "1900-04-01T00:00:00",
    "2020-01-01T07:00:00",
    "2020-01-07T14:00:00",
    "2020-01-08T09:00:00",
    "2020-01-15T13:00:00",
    "2020-03-04T09:00:00",
    "2020-04-01T09:00:00",
    "2020-06-24T09:00:00",
    "2020-06-24T10:00:00",
    "2020-07-04T17:00:00",
    "2025-01-07T14:00:00",
    "2025-02-25T14:00:00",
    "2025-03-05T15:00:00",
    // ABNF の境界
    "0000-01-01T00:00:00",
    "2020-02-29T23:59:59",
    "2016-12-31T23:59:60",
    "2020-01-01T00:00:60",
    "2020-07-01T08:59:60",
  ],
  [
    "2021-02-29T00:00:00",
    "1900-02-29T00:00:00",
    "2020-04-31T00:00:00",
    "2020-13-01T00:00:00",
    "2020-01-01T24:00:00",
    "2020-01-01T00:60:00",
    "2020-01-01T00:00:61",
    // draft 1.5.4 の不適合例から Z を除いたもの
    "2010-10-10T10:10:10.0",
    "2010-10-10T10:10:10.123",
    "2010-10-10T10:10:10Z",
    "2010-10-10T10:10:10+09:00",
    "2010-10-10t10:10:10",
    "2010-10-10 10:10:10",
    "2010-10-10T10:10",
    "2010-10-10",
    "2010-10-10T10:10:10\n",
    "",
    undefined,
  ],
);

defineCases(
  "DurationSchema",
  DurationSchema,
  [
    // draft 5 章
    "P1D",
    "PT0S",
    "PT10H30M",
    "PT1H",
    "PT1H30M",
    "PT2H",
    "PT30M",
    "PT3H",
    // dur-time の各分岐
    "PT30S",
    "PT1M",
    "PT1M5S",
    "PT1H15M",
    "PT1H30M15S",
    // dur-cal の各分岐
    "P1W",
    "P1W2D",
    "P1WT1H",
    "P1DT1H",
    "P1W2DT3H4M5S",
    "P10D",
    "P007D",
  ],
  [
    "PT1H30S",
    "P",
    "PT",
    "P1DT",
    "P1WT",
    "P1D2W",
    "P1DT1D",
    "PT1M1H",
    "PT1S1M",
    "P1.5D",
    "PT1.5H",
    "PT1,5H",
    "-P1D",
    "+P1D",
    "P-1D",
    "p1d",
    "P1d",
    "PT1h",
    "P1Y",
    "P1M",
    "P1MT1H",
    "P1Y2M3DT4H5M6S",
    "1D",
    "PD",
    "PTH",
    "P1DT2",
    " P1D",
    "P1D ",
    "P1D\n",
    "",
    1,
  ],
);

defineCases(
  "TimeZoneIdSchema",
  TimeZoneIdSchema,
  [
    // draft 5 章
    "America/New_York",
    "America/Los_Angeles",
    "Europe/Berlin",
    "Europe/London",
    "Australia/Melbourne",
    "Africa/Johannesburg",
    "Asia/Tokyo",
    "UTC",
    "Etc/GMT+9",
    "Etc/UTC",
    "GMT",
    "Asia/Kolkata",
    "Asia/Calcutta",
    "Europe/Kyiv",
    "Europe/Kiev",
    "Japan",
    "EST",
  ],
  [
    "",
    "Not/AZone",
    "Tokyo",
    "Asia/",
    "JST",
    "PST",
    "asia/tokyo",
    "ASIA/TOKYO",
    "Asia/Tokio",
    "+09:00",
    "-05:00",
    "+0900",
    "-05",
    "+Asia/Tokyo",
    "-Asia/Tokyo",
    "UTC+9",
    "Z",
    "Asia/Tokyo ",
    " Asia/Tokyo",
    undefined,
  ],
);

// draft 1.9.1
defineCases(
  "VersionSchema",
  VersionSchema,
  ["1.0", "2.0", "0.0", "10.25", "01.002"],
  [
    "",
    "2",
    "2.",
    ".0",
    "2.0.1",
    "v2.0",
    "2,0",
    "-2.0",
    "2.-1",
    "2.0 ",
    " 2.0",
    "1.0a",
    "2.0\n",
    2,
  ],
);

defineCases(
  "GeoUriSchema",
  GeoUriSchema,
  [
    // draft 5 章
    "geo:40.7829,-73.9654",
    "geo:40.7637,-73.9748",
    // RFC 5870 6 章
    "geo:48.2010,16.3695,183",
    "geo:48.198634,16.371648;crs=wgs84;u=40",
    "geo:90,-22.43;crs=WGS84",
    "geo:90,46",
    "geo:22.3,-118.4400",
    "geo:66,30;u=6.500;FOo=this%2dthat",
    "geo:66.0,30;u=6.5;foo=this-that",
    "geo:70,20;foo=1.00;bar=white",
    "geo:70,20;foo=1;bar=white",
    "geo:47,11;foo=blue;bar=white",
    "geo:47,11;bar=white;foo=blue",
    "geo:22,0;bar=Blue",
    "geo:22,0;BAR=blue",
    // ABNF の各分岐
    "GEO:1,2",
    "geo:0,0",
    "geo:-0,-0",
    "geo:0,0,0",
    "geo:0,0,-5.5",
    "geo:0,0,12345",
    "geo:0,0;crs=wgs84",
    "geo:0,0;CRS=wgs84",
    "geo:0,0;crs=other-crs",
    "geo:0,0;u=0",
    "geo:0,0;U=5.5",
    "geo:0,0;crs=wgs84;u=3",
    "geo:0,0;crs=wgs84;u=3;foo",
    "geo:0,0;foo",
    "geo:0,0;foo;bar=baz",
    "geo:0,0;a-b=c",
    "geo:0,0;foo=a[b]:c&d+e$f",
    "geo:0,0;foo=-_.!~*'()",
    "geo:0,0;foo=%2D%aF",
    "geo:0,0;crsx=1;ux=2",
    // 範囲の境界
    "geo:90,180",
    "geo:-90,-180",
    "geo:90.0,180.000",
    "geo:-90.00,-180.00",
    "geo:89.999999,179.999999",
    "geo:5,5",
    "geo:5,100",
    "geo:90,0,100000;crs=wgs84;u=0",
    // wgs84 以外の crs は範囲を検査しない
    "geo:100,200;crs=foo",
    "geo:1000,-9999.5,3;crs=epsg-4326;u=1",
    "geo:-0091,500;crs=Other",
    "geo:90.1,180.1;CRS=Other",
  ],
  [
    // RFC 5870 6.4 の本文のとおりの例 (区切りが ; で ABNF に合わない)
    "geo:22.300;-118.44",
    // WGS-84 の範囲
    "geo:90.1,0",
    "geo:-90.1,0",
    "geo:91,0",
    "geo:0,180.1",
    "geo:0,-180.1",
    "geo:0,181",
    "geo:100,0",
    "geo:0,1000",
    "geo:001,0",
    "geo:0,0001",
    "geo:100,0;crs=wgs84",
    "geo:100,0;crs=WGS84",
    "geo:0,181;crs=wgs84;u=3",
    "geo:0,181;u=3",
    "geo:0,181;foo=bar",
    // coordinates
    "",
    "geo:",
    "geo:1",
    "geo:1,",
    "geo:,1",
    "geo:1,2,3,4",
    "geo:1.,2",
    "geo:.5,2",
    "geo:+1,2",
    "geo:1e3,2",
    "geo:1,2,",
    "geo:1;2",
    "geo: 1,2",
    "geo:1, 2",
    "http:1,2",
    "geo//1,2",
    "geo:1,2\n",
    // parameter
    "geo:1,2;",
    "geo:1,2;crs=",
    "geo:1,2;crs",
    "geo:1,2;u=",
    "geo:1,2;u",
    "geo:1,2;u=-1",
    "geo:1,2;u=1.",
    "geo:1,2;u=a",
    "geo:1,2;foo=",
    "geo:1,2;foo=a b",
    "geo:1,2;foo=a/b",
    "geo:1,2;foo=a,b",
    "geo:1,2;foo=%2",
    "geo:1,2;foo=%GG",
    "geo:1,2;fo_o=a",
    "geo:1,2;=a",
    "geo:1,2;crs=a_b",
    // crs と u の順序と重複
    "geo:1,2;u=1;crs=wgs84",
    "geo:1,2;crs=wgs84;crs=wgs84",
    "geo:1,2;crs=a;CRS=b",
    "geo:1,2;u=1;u=2",
    "geo:1,2;U=1;u=2",
    "geo:1,2;foo;u=1",
    "geo:1,2;foo;crs=wgs84",
    "geo:1,2;foo=bar;crs=wgs84",
    "geo:1,2;crs=wgs84;u=1;crs=wgs84",
    "geo:1,2;crs=wgs84;u=1;foo;u=2",
    "geo:1,2;crs=wgs84;foo;crs",
    undefined,
    1,
  ],
);

test("UtcDateTimeSchema と LocalDateTimeSchema は Z の有無で通す値が分かれる", () => {
  for (const value of utcAccepted) {
    expect(v.safeParse(UtcDateTimeSchema, value).success).toBe(true);
    expect(v.safeParse(LocalDateTimeSchema, value).success).toBe(false);
    expect(v.safeParse(LocalDateTimeSchema, value.slice(0, -1)).success).toBe(
      true,
    );
  }
});

// draft 1.5.2
defineCases(
  "IntSchema",
  IntSchema,
  [0, 1, -1, 1.0, 2 ** 31, -(2 ** 31), 2 ** 53 - 1, -(2 ** 53 - 1)],
  [
    2 ** 53,
    -(2 ** 53),
    1.5,
    -0.5,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    "1",
    null,
    undefined,
  ],
);

// draft 1.5.3
defineCases(
  "UnsignedIntSchema",
  UnsignedIntSchema,
  [0, 1, 2 ** 32, 2 ** 53 - 1],
  [
    -1,
    2 ** 53,
    1.5,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    "1",
    null,
    undefined,
  ],
);

test("parseGeoUri: 緯度と経度を数値で返す", () => {
  expect(parseGeoUri("geo:35.6312,139.0354")).toEqual({
    latitude: 35.6312,
    longitude: 139.0354,
  });
  expect(parseGeoUri("geo:-33.8688,-151.2093")).toEqual({
    latitude: -33.8688,
    longitude: -151.2093,
  });
  expect(parseGeoUri("GEO:1,2")).toEqual({ latitude: 1, longitude: 2 });
  expect(parseGeoUri("geo:90,-180")).toEqual({ latitude: 90, longitude: -180 });
});

test("parseGeoUri: 高度とパラメータを読み捨てる", () => {
  expect(parseGeoUri("geo:35,139,100")).toEqual({
    latitude: 35,
    longitude: 139,
  });
  expect(parseGeoUri("geo:35,139;u=5;foo=bar")).toEqual({
    latitude: 35,
    longitude: 139,
  });
});

test("parseGeoUri: crs が wgs84 の指定は読む", () => {
  expect(parseGeoUri("geo:35,139;crs=wgs84")).toEqual({
    latitude: 35,
    longitude: 139,
  });
  expect(parseGeoUri("geo:35,139;crs=WGS84;u=3")).toEqual({
    latitude: 35,
    longitude: 139,
  });
});

test("parseGeoUri: crs が wgs84 以外なら undefined", () => {
  expect(parseGeoUri("geo:100,200;crs=foo")).toBeUndefined();
  expect(parseGeoUri("geo:35,139;crs=epsg-4326")).toBeUndefined();
});

test("parseGeoUri: GeoUriSchema を通らない文字列と範囲外は undefined", () => {
  for (const value of [
    "",
    "geo:",
    "geo:1",
    "http:1,2",
    "geo:90.1,0",
    "geo:0,180.1",
    "geo:100,0",
  ]) {
    expect(parseGeoUri(value), value).toBeUndefined();
  }
});

test("parseGeoUri: GeoUriSchema の判定と矛盾しない (wgs84 以外の crs を除く)", () => {
  const values = [
    "geo:40.7829,-73.9654",
    "geo:48.2010,16.3695,183",
    "geo:90,180",
    "geo:-90,-180",
    "geo:0,0;foo=bar",
    "geo:90.1,0",
    "geo:0,181;crs=wgs84",
    "geo:001,0",
    "geo:1,2;",
    "geo:1.,2",
    "",
  ];
  for (const value of values) {
    expect(parseGeoUri(value) !== undefined, value).toBe(
      v.safeParse(GeoUriSchema, value).success,
    );
  }
});
