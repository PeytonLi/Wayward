import { Printer } from "lucide-react";
import { renderSVG } from "uqr";
import { spot, stops, type Stop } from "./domain";
import type { useRuns } from "./storage";
export type Reports = ReturnType<typeof useRuns>["reports"];
export const countAt = (reports: Reports, at: Stop) =>
  reports?.rows.filter((x) => x.at === at).length ?? 0;
export const scanLink = (board: string, at: Stop) =>
  `${location.origin}/lost#${at}-${board}`;
function Code({ url }: { url: string }) {
  return (
    <span
      className="code"
      dangerouslySetInnerHTML={{ __html: renderSVG(url, { border: 2 }) }}
    />
  );
}
/** Codes to put up at each turn, and how many people have used them. */
export default function Codes({ reports }: { reports: Reports }) {
  if (!reports) return <p>Codes need a connection. Try again in a moment.</p>;
  return (
    <article>
      <p>
        Put one up at each turn. Anyone who scans it can say they’re lost, and a
        pin appears on the model.
      </p>
      <ul className="codes">
        {stops.map((at) => (
          <li key={at}>
            <a
              href={scanLink(reports.board, at)}
              target="_blank"
              rel="noreferrer"
              aria-label={"Open the page for " + spot(at)}
            >
              <Code url={scanLink(reports.board, at)} />
            </a>
            <b>{spot(at)}</b>
            <small>{countAt(reports, at) || "None"} lost here</small>
          </li>
        ))}
      </ul>
      <button className="primary" onClick={() => print()}>
        <Printer /> Print the codes
      </button>
    </article>
  );
}
/** One page per spot. Only appears on paper. */
export function Posters({ reports }: { reports: NonNullable<Reports> }) {
  return (
    <div className="sheet posters">
      {stops.map((at) => (
        <article key={at}>
          <h1>Lost?</h1>
          <p>Scan this and tell us. It takes two taps.</p>
          <Code url={scanLink(reports.board, at)} />
          <small>{spot(at)}</small>
        </article>
      ))}
    </div>
  );
}
