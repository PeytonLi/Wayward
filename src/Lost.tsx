import { useState } from "react";
import { ArrowUpRight, Check } from "lucide-react";
import { places, spot, stops, type Place } from "./domain";
import { send } from "./storage";
import { report } from "./diagnostics";
const reasons = [
  ["name", "I can’t see that name on a sign"],
  ["stairs", "I can’t use the stairs"],
  ["lift", "The lift isn’t working"],
  ["other", "Something else"],
] as const;
/** What someone sees after scanning a code in the building. */
export default function Lost() {
  const [code, board = ""] = location.hash.slice(1).split("-"),
    at = stops.find((s) => s === code);
  const [to, choose] = useState<Place>(),
    [state, set] = useState<"" | "sending" | "sent" | "failed">("");
  async function tell(why: (typeof reasons)[number][0]) {
    set("sending");
    try {
      await send({ board, at: at!, to: to!, why });
      set("sent");
    } catch {
      report("sync-failure");
      set("failed");
    }
  }
  return (
    <main className="lost">
      <p className="brand">
        <span>
          <ArrowUpRight />
        </span>
        Linden Hospital
      </p>
      {!at || !/^[0-9a-f]{32}$/.test(board) ? (
        <>
          <h1>This code isn’t working</h1>
          <p>Please ask any member of staff for help.</p>
        </>
      ) : state === "sent" ? (
        <div role="status">
          <Check className="tick" />
          <h1>Thank you</h1>
          <p>
            The hospital can see this now. Any member of staff can take you to{" "}
            {places[to!].name}.
          </p>
        </div>
      ) : !to ? (
        <>
          <p>You’re here: {spot(at)}.</p>
          <h1>Where are you going?</h1>
          {(Object.keys(places) as Place[]).map((p) => (
            <button key={p} onClick={() => choose(p)}>
              {places[p].name}
            </button>
          ))}
        </>
      ) : (
        <>
          <p>Going to {places[to].name}.</p>
          <h1>What went wrong?</h1>
          {reasons.map(([why, text]) => (
            <button
              key={why}
              disabled={state === "sending"}
              onClick={() => tell(why)}
            >
              {text}
            </button>
          ))}
          {state === "failed" && (
            <p role="alert">
              That didn’t send. Please ask any member of staff.
            </p>
          )}
        </>
      )}
      <small>Fictional hospital. No name or location is collected.</small>
    </main>
  );
}
