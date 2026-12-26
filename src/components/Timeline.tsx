import { useEffect, useRef } from "react";
import { KIND_LABELS, type TimelineDay } from "../itinerary/timeline.ts";

export function Timeline({
  title,
  days,
  selected,
  selectedSeq,
  onSelect,
}: {
  title: string;
  days: TimelineDay[];
  selected: number | undefined;
  selectedSeq: number;
  onSelect: (pin: number) => void;
}) {
  const rowsRef = useRef(new Map<number, HTMLLIElement>());

  useEffect(() => {
    if (selected !== undefined) {
      rowsRef.current.get(selected)?.scrollIntoView({ block: "nearest" });
    }
  }, [selected, selectedSeq]);

  return (
    <div className="timeline">
      <h1 className="timeline-title">{title}</h1>
      {days.map((day) => (
        <section
          key={day.date.toString()}
          className="timeline-day"
          data-color={day.colorIndex}
        >
          <h2 className="timeline-day-heading">{day.label}</h2>
          <ul className="timeline-rows">
            {day.rows.map(({ item, label, pin }) => (
              <li
                key={item.uid}
                className="timeline-row"
                data-kind={item.kind}
                aria-current={
                  pin !== undefined && pin === selected ? "true" : undefined
                }
                ref={(element) => {
                  if (pin === undefined) {
                    return;
                  }
                  if (element === null) {
                    rowsRef.current.delete(pin);
                  } else {
                    rowsRef.current.set(pin, element);
                  }
                }}
              >
                <div className="timeline-body">
                  <span className="timeline-time">{label}</span>
                  <div className="timeline-main">
                    <span className="timeline-kind">
                      {KIND_LABELS[item.kind]}
                    </span>
                    <span className="timeline-item-title">{item.title}</span>
                    {pin === undefined ? null : (
                      <button
                        type="button"
                        className="timeline-pin"
                        aria-label={`地点 ${pin} を地図で表示`}
                        onClick={() => onSelect(pin)}
                      >
                        {pin}
                      </button>
                    )}
                  </div>
                  {item.location?.name === undefined ? null : (
                    <div className="timeline-location">
                      {item.location.name}
                    </div>
                  )}
                  {item.links.length === 0 ? null : (
                    <ul className="timeline-links">
                      {item.links.map((link, index) => (
                        <li key={`${link.href}-${index}`}>
                          <a
                            href={link.href}
                            target="_blank"
                            rel="noreferrer noopener"
                          >
                            {link.title}
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
