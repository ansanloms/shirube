import * as v from "valibot";
import { TIME_ZONE_NAMES } from "./timeZoneNames.ts";

// draft 1.5.1
export const IdSchema = v.pipe(
  v.string(),
  v.regex(
    /^[A-Za-z0-9_-]+$/,
    "英数字・ハイフン・アンダースコアだけからなる 1 文字以上の文字列にしてください。",
  ),
  v.maxBytes(255, "255 オクテット以内にしてください。"),
);

// draft 1.5.2
export const IntSchema = v.pipe(
  v.number(),
  v.integer("整数にしてください。"),
  v.minValue(-Number.MAX_SAFE_INTEGER, "-2^53+1 以上にしてください。"),
  v.maxValue(Number.MAX_SAFE_INTEGER, "2^53-1 以下にしてください。"),
);

// draft 1.5.3
export const UnsignedIntSchema = v.pipe(
  v.number(),
  v.integer("整数にしてください。"),
  v.minValue(0, "0 以上にしてください。"),
  v.maxValue(Number.MAX_SAFE_INTEGER, "2^53-1 以下にしてください。"),
);

const DATE_FULLYEAR = "[0-9]{4}";
const DATE_MONTH = "[0-9]{2}";
const DATE_MDAY = "[0-9]{2}";
const TIME_HOUR = "[0-9]{2}";
const TIME_MINUTE = "[0-9]{2}";
const TIME_SECOND = "[0-9]{2}";
const FULL_DATE = `(${DATE_FULLYEAR})-(${DATE_MONTH})-(${DATE_MDAY})`;
const PARTIAL_TIME = `(${TIME_HOUR}):(${TIME_MINUTE}):(${TIME_SECOND})`;

const UTC_DATE_TIME = new RegExp(`^${FULL_DATE}T${PARTIAL_TIME}Z$`);
const LOCAL_DATE_TIME = new RegExp(`^${FULL_DATE}T${PARTIAL_TIME}$`);

const isLeapYear = (year: number): boolean =>
  year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);

const daysInMonth = (year: number, month: number): number =>
  month === 2 ? (isLeapYear(year) ? 29 : 28) : [4, 6, 9, 11].includes(month) ? 30 : 31;

// RFC 3339 5.6・5.7
// 秒の 60 は RFC 3339 の文法が許し、draft が禁じていない。
// UTC は閏秒が月末の 23:59 にしか入らないので、その場合に限る。
// Local はオフセットが分からないので、限らない。
const hasValidDateTimeValues = (match: RegExpExecArray, isUtc: boolean): boolean => {
  const [year, month, day, hour, minute, second] = match.slice(1).map(Number) as [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  return (
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= daysInMonth(year, month) &&
    hour <= 23 &&
    minute <= 59 &&
    second <= 60 &&
    (!isUtc || second < 60 || (day === daysInMonth(year, month) && hour === 23 && minute === 59))
  );
};

const isDateTime =
  (pattern: RegExp, isUtc: boolean) =>
  (value: string): boolean => {
    const match = pattern.exec(value);
    return match !== null && hasValidDateTimeValues(match, isUtc);
  };

// draft 1.5.4
export const UtcDateTimeSchema = v.pipe(
  v.string(),
  v.regex(UTC_DATE_TIME, "YYYY-MM-DDTHH:MM:SSZ の形式にしてください。"),
  v.check(isDateTime(UTC_DATE_TIME, true), "実在する日時にしてください。"),
);

// draft 1.5.5
export const LocalDateTimeSchema = v.pipe(
  v.string(),
  v.regex(LOCAL_DATE_TIME, "YYYY-MM-DDTHH:MM:SS の形式にしてください。"),
  v.check(isDateTime(LOCAL_DATE_TIME, false), "実在する日時にしてください。"),
);

const DIGIT = "[0-9]";
const DUR_SECOND = `${DIGIT}+S`;
const DUR_MINUTE = `${DIGIT}+M(?:${DUR_SECOND})?`;
const DUR_HOUR = `${DIGIT}+H(?:${DUR_MINUTE})?`;
const DUR_TIME = `T(?:${DUR_HOUR}|${DUR_MINUTE}|${DUR_SECOND})`;
const DUR_DAY = `${DIGIT}+D`;
const DUR_WEEK = `${DIGIT}+W`;
const DUR_CAL = `(?:${DUR_WEEK}(?:${DUR_DAY})?|${DUR_DAY})`;
const DURATION = new RegExp(`^P(?:${DUR_CAL}(?:${DUR_TIME})?|${DUR_TIME})$`);

// draft 1.5.6
export const DurationSchema = v.pipe(
  v.string(),
  v.regex(DURATION, "P1DT2H30M のような ISO 8601 の期間にしてください。"),
);

// draft 1.5.8
export const TimeZoneIdSchema = v.pipe(
  v.string(),
  v.check(
    (value) => TIME_ZONE_NAMES.has(value),
    "IANA タイムゾーンデータベースの名前にしてください。",
  ),
);

// draft 1.9.1
export const VersionSchema = v.pipe(
  v.string(),
  v.regex(/^[0-9]+\.[0-9]+$/, "2.0 のような major.minor の形式にしてください。"),
);

const ALPHANUM = "[A-Za-z0-9]";
const LABELTEXT = `(?:${ALPHANUM}|-)+`;
const PNUM = `${DIGIT}+(?:\\.${DIGIT}+)?`;
const NUM = `-?${PNUM}`;
const MARK = "[-_.!~*'()]";
const UNRESERVED = `(?:${ALPHANUM}|${MARK})`;
const P_UNRESERVED = "[\\[\\]:&+$]";
const PCT_ENCODED = "%[0-9A-Fa-f]{2}";
const PARAMCHAR = `(?:${P_UNRESERVED}|${UNRESERVED}|${PCT_ENCODED})`;
const PVALUE = `${PARAMCHAR}+`;
const COORD_A = NUM;
const COORD_B = NUM;
const COORD_C = NUM;
const COORDINATES = `(${COORD_A}),(${COORD_B})(?:,${COORD_C})?`;
const CRSLABEL = LABELTEXT;
const CRSP = `;crs=(${CRSLABEL})`;
const UVAL = PNUM;
const UNCP = `;u=${UVAL}`;
const PNAME = `(?!(?:crs|u)(?:=|;|$))${LABELTEXT}`;
const PARAMETER = `;${PNAME}(?:=${PVALUE})?`;
const P = `(?:${CRSP})?(?:${UNCP})?(?:${PARAMETER})*`;
const GEO_PATH = `${COORDINATES}${P}`;
const GEO_URI = new RegExp(`^geo:${GEO_PATH}$`, "i");

const LATITUDE = /^-?[0-9]{1,2}(?:\.[0-9]+)?$/;
const LONGITUDE = /^-?[0-9]{1,3}(?:\.[0-9]+)?$/;

// RFC 5870 3.3・3.4.2
const isValidGeoUri = (value: string): boolean => {
  const match = GEO_URI.exec(value);
  if (match === null) {
    return false;
  }
  const [, latitude, longitude, crs] = match as unknown as [
    string,
    string,
    string,
    string | undefined,
  ];
  if (crs !== undefined && crs.toLowerCase() !== "wgs84") {
    return true;
  }
  return (
    LATITUDE.test(latitude) &&
    Math.abs(Number(latitude)) <= 90 &&
    LONGITUDE.test(longitude) &&
    Math.abs(Number(longitude)) <= 180
  );
};

// RFC 5870 3.3・3.4
export const GeoUriSchema = v.pipe(
  v.string(),
  v.check(isValidGeoUri, "geo:緯度,経度 の形式の geo URI にしてください。"),
);
