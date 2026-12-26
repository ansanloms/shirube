import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toPins, type TimelineDay } from "../itinerary/timeline.ts";
import { MapView } from "./MapView.tsx";
import { Timeline } from "./Timeline.tsx";

const WIDE_QUERY = "(min-width: 48rem)";
const PANEL_GAP = 12;

export function Viewer({
  title,
  days,
}: {
  title: string;
  days: TimelineDay[];
}) {
  const [selection, setSelection] = useState<
    { pin: number; seq: number } | undefined
  >(undefined);
  const [open, setOpen] = useState(true);
  const [wide, setWide] = useState(() => window.matchMedia(WIDE_QUERY).matches);
  const panelRef = useRef<HTMLElement>(null);
  const select = (pin: number) =>
    setSelection((prev) => ({ pin, seq: (prev?.seq ?? 0) + 1 }));
  const pins = useMemo(() => toPins(days), [days]);

  useEffect(() => {
    const query = window.matchMedia(WIDE_QUERY);
    const update = () => setWide(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!open && !wide && panelRef.current !== null) {
      panelRef.current.scrollTop = 0;
    }
  }, [open, wide, selection]);

  const getCovered = useCallback((): { left: number; bottom: number } => {
    const rect = panelRef.current?.getBoundingClientRect();
    if (rect === undefined) {
      return { left: 0, bottom: 0 };
    }
    if (window.matchMedia(WIDE_QUERY).matches) {
      return { left: rect.right + PANEL_GAP, bottom: 0 };
    }
    return { left: 0, bottom: window.innerHeight - rect.top };
  }, []);

  return (
    <main className="viewer">
      <MapView
        pins={pins}
        selected={selection?.pin}
        selectedSeq={selection?.seq ?? 0}
        onSelect={select}
        getCovered={getCovered}
      />
      <aside
        className="viewer-panel"
        aria-label="タイムライン"
        data-open={open ? "true" : "false"}
        ref={panelRef}
      >
        <button
          type="button"
          className="viewer-sheet-handle"
          aria-expanded={open}
          aria-controls="viewer-timeline"
          aria-label={open ? "タイムラインを閉じる" : "タイムラインを開く"}
          onClick={() => {
            setOpen((prev) => !prev);
            setSelection((prev) =>
              prev === undefined ? prev : { pin: prev.pin, seq: prev.seq + 1 },
            );
          }}
        />
        <div
          id="viewer-timeline"
          className="viewer-panel-body"
          inert={!wide && !open}
        >
          <Timeline
            title={title}
            days={days}
            selected={selection?.pin}
            selectedSeq={selection?.seq ?? 0}
            onSelect={select}
          />
        </div>
      </aside>
    </main>
  );
}
