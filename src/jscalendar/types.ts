import * as v from "valibot";
import { TIME_ZONE_NAMES } from "./timeZoneNames.ts";

// draft 1.5.1
export const IdSchema = v.pipe(
  v.string(),
  v.regex(
    /^[A-Za-z0-9_-]+$/,
    "Must be a string of one or more letters, digits, hyphens, and underscores.",
  ),
  v.maxBytes(255, "Must be at most 255 octets."),
);

// draft 1.5.2
export const IntSchema = v.pipe(
  v.number(),
  v.integer("Must be an integer."),
  v.minValue(-Number.MAX_SAFE_INTEGER, "Must be at least -2^53+1."),
  v.maxValue(Number.MAX_SAFE_INTEGER, "Must be at most 2^53-1."),
);

// draft 1.5.3
export const UnsignedIntSchema = v.pipe(
  v.number(),
  v.integer("Must be an integer."),
  v.minValue(0, "Must be at least 0."),
  v.maxValue(Number.MAX_SAFE_INTEGER, "Must be at most 2^53-1."),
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
  month === 2
    ? isLeapYear(year)
      ? 29
      : 28
    : [4, 6, 9, 11].includes(month)
      ? 30
      : 31;

// RFC 3339 5.6・5.7
// 秒の 60 は RFC 3339 の文法が許し、draft が禁じていない。
// UTC は閏秒が月末の 23:59 にしか入らないので、その場合に限る。
// Local はオフセットが分からないので、限らない。
const hasValidDateTimeValues = (
  match: RegExpExecArray,
  isUtc: boolean,
): boolean => {
  const [year, month, day, hour, minute, second] = match
    .slice(1)
    .map(Number) as [number, number, number, number, number, number];
  return (
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= daysInMonth(year, month) &&
    hour <= 23 &&
    minute <= 59 &&
    second <= 60 &&
    (!isUtc ||
      second < 60 ||
      (day === daysInMonth(year, month) && hour === 23 && minute === 59))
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
  v.regex(UTC_DATE_TIME, "Must be in the format YYYY-MM-DDTHH:MM:SSZ."),
  v.check(
    isDateTime(UTC_DATE_TIME, true),
    "Must be an existing date and time.",
  ),
);

// draft 1.5.5
export const LocalDateTimeSchema = v.pipe(
  v.string(),
  v.regex(LOCAL_DATE_TIME, "Must be in the format YYYY-MM-DDTHH:MM:SS."),
  v.check(
    isDateTime(LOCAL_DATE_TIME, false),
    "Must be an existing date and time.",
  ),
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
  v.regex(DURATION, "Must be an ISO 8601 duration such as P1DT2H30M."),
);

// draft 1.5.8
export const TimeZoneIdSchema = v.pipe(
  v.string(),
  v.check(
    (value) => TIME_ZONE_NAMES.has(value),
    "Must be a name in the IANA Time Zone Database.",
  ),
);

// draft 1.9.1
export const VersionSchema = v.pipe(
  v.string(),
  v.regex(/^[0-9]+\.[0-9]+$/, "Must be in major.minor format such as 2.0."),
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

type GeoUriParts = {
  readonly latitude: string;
  readonly longitude: string;
  readonly crs: string | undefined;
};

const matchGeoUri = (value: string): GeoUriParts | undefined => {
  const match = GEO_URI.exec(value);
  if (match === null) {
    return undefined;
  }
  const [, latitude, longitude, crs] = match as unknown as [
    string,
    string,
    string,
    string | undefined,
  ];
  return { latitude, longitude, crs };
};

const isWgs84 = (crs: string | undefined): boolean =>
  crs === undefined || crs.toLowerCase() === "wgs84";

const isWithinWgs84 = ({ latitude, longitude }: GeoUriParts): boolean =>
  LATITUDE.test(latitude) &&
  Math.abs(Number(latitude)) <= 90 &&
  LONGITUDE.test(longitude) &&
  Math.abs(Number(longitude)) <= 180;

// RFC 5870 3.3・3.4.2
const isValidGeoUri = (value: string): boolean => {
  const parts = matchGeoUri(value);
  return parts !== undefined && (!isWgs84(parts.crs) || isWithinWgs84(parts));
};

// RFC 5870 3.3・3.4.2
export const parseGeoUri = (
  value: string,
): { latitude: number; longitude: number } | undefined => {
  const parts = matchGeoUri(value);
  return parts !== undefined && isWgs84(parts.crs) && isWithinWgs84(parts)
    ? { latitude: Number(parts.latitude), longitude: Number(parts.longitude) }
    : undefined;
};

// RFC 5870 3.3・3.4
export const GeoUriSchema = v.pipe(
  v.string(),
  v.check(
    isValidGeoUri,
    "Must be a geo URI in the format geo:latitude,longitude.",
  ),
);
