import { createFileRoute } from "@tanstack/react-router";
import * as v from "valibot";
import { useMemo } from "react";
import { Viewer } from "../components/Viewer.tsx";
import { loadItinerary } from "../itinerary/load.ts";
import { toTimelineDays } from "../itinerary/timeline.ts";

export const Route = createFileRoute("/")({
  validateSearch: v.object({ src: v.optional(v.string()) }),
  loaderDeps: ({ search }) => ({ src: search.src }),
  loader: ({ deps }) =>
    deps.src === undefined || deps.src === ""
      ? undefined
      : loadItinerary(deps.src, { baseUrl: window.location.href }),
  component: Index,
});

function Index() {
  const result = Route.useLoaderData();
  const days = useMemo(
    () => (result?.type === "ok" ? toTimelineDays(result.items) : []),
    [result],
  );

  if (result === undefined) {
    return (
      <main className="page">
        <p>
          JSON の URL が指定されていません。`?src=&lt;URL&gt;`
          を付けて開いてください。
        </p>
      </main>
    );
  }
  if (result.type === "error") {
    return (
      <main className="page">
        <p>旅程を読み込めませんでした</p>
        <ul>
          {result.messages.map((message, index) => (
            <li key={index}>{message}</li>
          ))}
        </ul>
      </main>
    );
  }
  return <Viewer title={result.group.title} days={days} />;
}
