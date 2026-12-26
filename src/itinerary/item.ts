import { KINDS, type ItineraryEvent, type ItineraryKind } from "./event.ts";
import type { ItineraryGroup } from "./group.ts";
import { parseGeoUri } from "../jscalendar/types.ts";

export type ItineraryItem = {
  uid: string;
  title: string;
  kind: ItineraryKind;
  time:
    | { type: "date"; start: Temporal.PlainDate; end: Temporal.PlainDate }
    | {
        type: "time";
        start: Temporal.PlainDateTime;
        end: Temporal.PlainDateTime | undefined;
      };
  location:
    | {
        name: string | undefined;
        position: { latitude: number; longitude: number } | undefined;
      }
    | undefined;
  links: { title: string; href: string }[];
};

const timeOf = (event: ItineraryEvent): ItineraryItem["time"] => {
  const start = Temporal.PlainDateTime.from(event.start);
  if (event.showWithoutTime === true) {
    const { days, weeks } = Temporal.Duration.from(event.duration ?? "P1D");
    return {
      type: "date",
      start: start.toPlainDate(),
      end: start.toPlainDate().add({ days: days + weeks * 7 - 1 }),
    };
  }
  return {
    type: "time",
    start,
    end:
      event.duration === undefined
        ? undefined
        : start
            .toZonedDateTime(event.timeZone)
            .add(Temporal.Duration.from(event.duration))
            .toPlainDateTime(),
  };
};

const locationOf = ({
  locations,
  mainLocationId,
}: ItineraryEvent): ItineraryItem["location"] => {
  if (locations === undefined) {
    return undefined;
  }
  const key = mainLocationId ?? Object.keys(locations)[0];
  const location = key === undefined ? undefined : locations[key];
  return location === undefined
    ? undefined
    : {
        name: location.name,
        position:
          location.coordinates === undefined
            ? undefined
            : parseGeoUri(location.coordinates),
      };
};

const isWebUrl = (href: string): boolean =>
  URL.canParse(href) && ["http:", "https:"].includes(new URL(href).protocol);

const linksOf = ({ links }: ItineraryEvent): ItineraryItem["links"] =>
  Object.entries(links ?? {})
    .filter(([, link]) => isWebUrl(link.href))
    .map(([key, link]) => ({
      title: link.title === undefined || link.title === "" ? key : link.title,
      href: new URL(link.href).href,
    }));

const toItineraryItem = (event: ItineraryEvent): ItineraryItem => ({
  uid: event.uid,
  title: event.title,
  kind: KINDS.filter((kind) => Object.hasOwn(event.keywords, kind))[0],
  time: timeOf(event),
  location: locationOf(event),
  links: linksOf(event),
});

export const toItineraryItems = (group: ItineraryGroup): ItineraryItem[] =>
  group.entries.map(toItineraryItem);
