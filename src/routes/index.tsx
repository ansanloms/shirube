import { createFileRoute } from "@tanstack/react-router";
import * as v from "valibot";
import { loadItinerary } from "../itinerary/load.ts";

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

  if (result === undefined) {
    return <p>JSON の URL が指定されていません。`?src=&lt;URL&gt;` を付けて開いてください。</p>;
  }
  if (result.type === "error") {
    return (
      <div>
        <p>旅程を読み込めませんでした</p>
        <ul>
          {result.messages.map((message, index) => (
            <li key={index}>{message}</li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <div>
      <h1>{result.group.title}</h1>
      <ul>
        {result.items.map((item) => (
          <li key={item.uid}>
            {item.time.start.toString()}
            {item.time.end === undefined ? "" : ` – ${item.time.end.toString()}`} {item.title}
            {item.location?.name === undefined ? "" : ` ${item.location.name}`}
          </li>
        ))}
      </ul>
    </div>
  );
}
