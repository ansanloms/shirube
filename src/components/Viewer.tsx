import { useMemo, useState } from "react";
import { toPins, type TimelineDay } from "../itinerary/timeline.ts";
import { MapView } from "./MapView.tsx";
import { Timeline } from "./Timeline.tsx";

export function Viewer({ title, days }: { title: string; days: TimelineDay[] }) {
  const [selection, setSelection] = useState<{ pin: number; seq: number } | undefined>(undefined);
  const select = (pin: number) => setSelection((prev) => ({ pin, seq: (prev?.seq ?? 0) + 1 }));
  const pins = useMemo(() => toPins(days), [days]);
  return (
    <main className="viewer">
      <MapView
        pins={pins}
        selected={selection?.pin}
        selectedSeq={selection?.seq ?? 0}
        onSelect={select}
      />
      <aside className="viewer-panel" aria-label="タイムライン">
        <Timeline
          title={title}
          days={days}
          selected={selection?.pin}
          selectedSeq={selection?.seq ?? 0}
          onSelect={select}
        />
      </aside>
    </main>
  );
}
