import { createFileRoute } from "@tanstack/react-router";
import * as v from "valibot";

export const Route = createFileRoute("/")({
  validateSearch: v.object({ src: v.optional(v.string()) }),
  component: Index,
});

function Index() {
  const { src } = Route.useSearch();

  return src ? (
    <p>取得元: {src}</p>
  ) : (
    <p>JSON の URL が指定されていません。`?src=&lt;URL&gt;` を付けて開いてください。</p>
  );
}
