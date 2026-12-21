import { KIND_LABELS, type TimelineDay } from "../itinerary/timeline.ts";

export function Timeline({ title, days }: { title: string; days: TimelineDay[] }) {
  return (
    <main className="page timeline">
      <h1 className="timeline-title">{title}</h1>
      {days.map((day) => (
        <section key={day.date.toString()} className="timeline-day" data-color={day.colorIndex}>
          <h2 className="timeline-day-heading">{day.label}</h2>
          <ul className="timeline-rows">
            {day.rows.map(({ item, label, pin }) => (
              <li key={item.uid} className="timeline-row" data-kind={item.kind}>
                <span className="timeline-time">{label}</span>
                <div className="timeline-body">
                  <div className="timeline-main">
                    <span className="timeline-kind">{KIND_LABELS[item.kind]}</span>
                    <span className="timeline-item-title">{item.title}</span>
                    {pin === undefined ? null : (
                      <span className="timeline-pin" role="img" aria-label={`地点 ${pin}`}>
                        {pin}
                      </span>
                    )}
                  </div>
                  {item.location?.name === undefined ? null : (
                    <div className="timeline-location">{item.location.name}</div>
                  )}
                  {item.links.length === 0 ? null : (
                    <ul className="timeline-links">
                      {item.links.map((link, index) => (
                        <li key={`${link.href}-${index}`}>
                          <a href={link.href} target="_blank" rel="noreferrer noopener">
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
    </main>
  );
}
