import { useRuns } from "./storage";
import Speech from "./Speech";
import { report } from "./diagnostics";
import { clientId } from "./provider";
import Visitor, { Portrait, people } from "./Visitor";
import "@fontsource-variable/atkinson-hyperlegible-next";
import {
  Play,
  Pause,
  Volume2,
  RotateCcw,
  Box,
  Eye,
  Map as MapIcon,
  ArrowRight,
  ArrowUpRight,
  Check,
  X,
  Link,
  TriangleAlert,
} from "lucide-react";
import {
  lazy,
  Suspense,
  useEffect,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createRoot } from "react-dom/client";
import {
  rooms,
  edges,
  run,
  script,
  A,
  B,
  presets,
  profiles,
  simulate,
  type Revision,
  type Node,
  type Side,
} from "./domain";
import "./style.css";
const Review = lazy(() => import("./Review"));
const Scene = lazy(() => import("./Scene"));
function MapView({
  path,
  r,
  color,
}: {
  path: Node[];
  r: Revision;
  color: string;
}) {
  const here = path[path.length - 1];
  const pos = (n: Node) => rooms[n].slice(0, 2).join(",");
  return (
    <svg
      viewBox="0 0 710 440"
      aria-label="Linden Hospital route diagram"
      role="img"
    >
      {[18, 274].map((y, i) => (
        <g key={y}>
          <rect
            x="15"
            y={y}
            width="680"
            height={i ? 150 : 235}
            rx="17"
            fill="#fdfdf8"
            stroke="#d5ded6"
          />
          <text x="34" y={y + 25} className="level">
            {i ? "Level 1" : "Level 2"}
          </text>
        </g>
      ))}
      {edges.map(([a, b, v]) => (
        <polyline
          key={a + b}
          points={pos(a) + " " + pos(b)}
          stroke={v ? "#b3c3be" : "#e3e9e3"}
          strokeWidth={v ? 3 : 22}
          strokeDasharray={v ? "5 6" : ""}
          strokeLinecap="round"
        />
      ))}
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="6"
        strokeLinejoin="round"
        points={path.map(pos).join(" ")}
      />
      {(Object.keys(rooms) as Node[]).map((n) => {
        const [x, y, label] = rooms[n],
          closed = r.closed.some((side) => label === side + " Lift");
        return (
          <g key={n} transform={"translate(" + x + " " + y + ")"}>
            <circle
              r={here === n ? 11 : 6}
              fill={closed ? "#ba422e" : path.includes(n) ? color : "#83958b"}
              stroke="white"
              strokeWidth="2"
            />
            <text
              textAnchor="middle"
              y={n === "pharmacy" ? 24 : -16}
              fill={closed ? "#ba422e" : "#223d35"}
            >
              {label}
              {closed ? " ×" : ""}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
const labels = [
  "Original directions",
  "Clearer directions",
  "East Lift breaks",
  "Reroute west",
  "Both lifts break",
];
const modes = [
  { label: "Model", icon: Box },
  { label: "Eye level", icon: Eye },
  { label: "Map", icon: MapIcon },
];
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
type Result = ReturnType<typeof run>[number];
function goTo(id: string) {
  const target = document.getElementById(id);
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: "start" });
}
function same(a: Revision, b: Revision) {
  return (
    a.alias === b.alias &&
    a.transport === b.transport &&
    a.side === b.side &&
    a.sign === b.sign &&
    [...a.closed].sort().join() === [...b.closed].sort().join()
  );
}
const arrivals = (results: Result[]) => results.filter((x) => x.arrived).length;
function outcome(x: Result, r: Revision, who: number) {
  const { name } = people[who];
  switch (x.rule) {
    case "ARRIVED":
      return {
        short: "Arrived",
        title: name + " found Oncology",
        why:
          !r.alias && who === 0 && r.sign.toLowerCase().trim() === "oncology"
            ? "Sofia already knows that Oncology and the Cancer Centre are the same place."
            : "Every direction matched what " + name + " saw on the way.",
      };
    case "NAME":
      return {
        short: "Lost at the junction",
        title: name + " can’t find the sign",
        why: `The directions say “${r.sign.trim()}”. The sign says “Cancer Centre”.`,
      };
    case "STEPS":
      return {
        short: "Stopped by stairs",
        title: name + " can’t take the stairs",
        why: "The directions offer no step-free way up to level 2.",
      };
    case "CLOSED":
      return {
        short: r.side + " Lift is closed",
        title: name + " is stuck at the lift",
        why: `The directions depend on the ${r.side} Lift, which is out of order.`,
      };
    case "WRONG":
      return {
        short: "Ended up in Imaging",
        title: name + " is in the wrong clinic",
        why: "The signs in these directions lead to Imaging.",
      };
    default:
      return {
        short: "Directions don’t work",
        title: name + " can’t follow this",
        why: x.reason,
      };
  }
}
function playLine(i: number) {
  document.querySelectorAll("audio").forEach((a) => a.pause());
  const a = document.getElementById("line" + i) as HTMLAudioElement;
  a.currentTime = 0;
  void a.play().catch((error) => {
    if (error.name !== "AbortError") a.controls = true;
  });
}
function App() {
  const code = new URLSearchParams(location.search).get("sample") || "";
  const sample = Object.hasOwn(presets, code)
    ? presets[code as keyof typeof presets]
    : undefined;
  const { history, latest, add, reset, status } = useRuns(sample);
  const [view, show] = useState("Model"),
    [playing, play] = useState(!calm),
    [step, seek] = useState(calm ? 100 : 0),
    [compare, pick] = useState(-1);
  const [edits, set] = useState<Revision | null>(null),
    [selected, select] = useState(1),
    [before, toggle] = useState(false),
    [copied, copy] = useState(false);
  const r = history[history.length - 1],
    draft = edits ?? r,
    results = latest ?? run(r),
    baseline =
      history[
        Math.min(compare < 0 ? history.length - 2 : compare, history.length - 2)
      ],
    prev = baseline ? run(baseline) : null,
    past = before && !!prev;
  const shown = past ? baseline : r,
    shownResults = past ? prev : results,
    visitor = shownResults[selected],
    person = people[selected],
    detail = outcome(visitor, shown, selected),
    score = arrivals(shownResults);
  const last = visitor.path.length - 1,
    index = Math.min(step, last),
    here = visitor.path[index];
  useEffect(() => {
    if (!playing) return;
    if (step >= last) {
      play(false);
      return;
    }
    const timer = setTimeout(() => seek(step + 1), 900);
    return () => clearTimeout(timer);
  }, [step, playing, last]);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => copy(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  const dirty = !same(r, draft);
  const repair: Revision = {
    ...B,
    closed: r.closed,
    side: r.closed.includes("East") ? "West" : "East",
  };
  const canRepair = run(repair).every((x) => x.arrived);
  const share = Object.entries(presets).find(([, v]) => same(v, r))?.[0];
  const pharmacy = profiles.filter((p) => simulate(r, p, true).arrived).length;
  function restart() {
    seek(calm ? 100 : 0);
    play(!calm);
  }
  function test(next: Revision) {
    set(null);
    add(next);
    toggle(false);
    const outcomes = run(next);
    // Stay with the current visitor unless someone else is the one who fails.
    if (outcomes[selected].arrived) {
      const failed = outcomes.findIndex((x) => !x.arrived);
      if (failed >= 0) select(failed);
    }
    restart();
    if (matchMedia("(max-width: 760px)").matches) goTo("journey");
  }
  function patch(update: Partial<Revision>) {
    set({ ...draft, ...update });
  }
  const lines = script(draft);
  const controls: ReactNode[] = [
    <>
      At reception go{" "}
      <select
        aria-label="Corridor"
        value={draft.side}
        onChange={(e) => patch({ side: e.target.value as Side })}
      >
        <option value="East">east</option>
        <option value="West">west</option>
      </select>
    </>,
    <>
      Take{" "}
      <select
        aria-label="Way up"
        value={draft.transport}
        onChange={(e) =>
          patch({ transport: e.target.value as Revision["transport"] })
        }
      >
        <option value="Stairs">the stairs</option>
        <option value="Lift">{draft.side} Lift</option>
      </select>{" "}
      to level 2
    </>,
    <>Continue to the junction</>,
    <>
      Follow signs for{" "}
      <input
        type="text"
        aria-label="Name to follow on signs"
        maxLength={70}
        value={draft.sign}
        onChange={(e) => patch({ sign: e.target.value })}
      />
    </>,
  ];
  return (
    <>
      <a className="skip" href="#journey">
        Skip to simulation
      </a>
      <header>
        <div className="bar">
          <a className="brand" href="/">
            <span>
              <ArrowUpRight />
            </span>
            Wayward
          </a>
          <small className="connection">{status}</small>
          {sample ? (
            <a className="button" href="/">
              Open the studio
            </a>
          ) : (
            <button
              onClick={() => {
                set(null);
                reset();
                toggle(false);
                pick(-1);
                select(1);
                restart();
              }}
            >
              <RotateCcw /> Reset demo
            </button>
          )}
        </div>
        <h1>Can they find Oncology?</h1>
        <p>
          Three simulated visitors follow your hospital’s directions word for
          word. See who gets lost, and which words did it.
        </p>
        {sample ? (
          <p className="shared">
            Shared example · {labels["ABCDE".indexOf(code)]}
          </p>
        ) : (
          <nav aria-label="Example situations">
            {Object.values(presets).map((v, i) => (
              <button key={i} aria-pressed={same(v, r)} onClick={() => test(v)}>
                {labels[i]}
              </button>
            ))}
          </nav>
        )}
      </header>
      <main>
        <div className="grid">
          <aside id="directions" tabIndex={-1} aria-label="Directions">
            <>
              <h2>Reception says</h2>
              <ol className="script">
                {controls.map((line, i) => (
                  <li
                    key={i}
                    className={
                      !dirty && !past && visitor.phrase === i ? "wrong" : ""
                    }
                  >
                    <div>{sample ? lines[i].slice(0, -1) : line}</div>
                    {lines[i] === script(A)[i] && (
                      <span className="clip">
                        <button
                          className="icon"
                          aria-label={"Hear line " + (i + 1)}
                          title="Hear this line"
                          onClick={() => playLine(i)}
                        >
                          <Volume2 />
                        </button>
                        <audio
                          preload="none"
                          id={"line" + i}
                          src={"/sample" + (i + 1) + ".wav"}
                        />
                      </span>
                    )}
                  </li>
                ))}
              </ol>
              {!sample && <Speech apply={patch} />}
              <h2>The letter says</h2>
              <p className="letter">
                Your appointment is in <b>Oncology</b>
                {draft.alias && (
                  <>
                    , signed as <b>Cancer Centre</b>
                  </>
                )}
                , level 2.
              </p>
              {!sample && (
                <label className="check">
                  <input
                    type="checkbox"
                    checked={draft.alias}
                    onChange={(e) => patch({ alias: e.target.checked })}
                  />
                  Mention the name on the sign
                </label>
              )}
              {!draft.alias && (
                <p className="note">
                  <TriangleAlert /> The hospital’s sign says Cancer Centre, not
                  Oncology.
                </p>
              )}
              <h2>Lifts today</h2>
              {(["East", "West"] as Side[]).map((side) => {
                const closed = draft.closed.includes(side);
                return (
                  <label key={side} className="switch">
                    {side} Lift
                    <span className={closed ? "off" : ""}>
                      {closed ? "Out of order" : "Working"}
                    </span>
                    {!sample && (
                      <input
                        type="checkbox"
                        role="switch"
                        checked={!closed}
                        onChange={() =>
                          patch({
                            closed: closed
                              ? draft.closed.filter((s) => s !== side)
                              : [...draft.closed, side],
                          })
                        }
                      />
                    )}
                  </label>
                );
              })}
            </>
            {!sample && (
              <div className="actions">
                <button
                  className="primary"
                  disabled={!dirty}
                  onClick={() => test(draft)}
                >
                  Test directions <ArrowRight />
                </button>
                {dirty ? (
                  <button className="quiet" onClick={() => set(null)}>
                    Discard changes
                  </button>
                ) : (
                  <p>Change anything above, then test it.</p>
                )}
              </div>
            )}
          </aside>
          <section
            id="journey"
            aria-label="Journey simulation"
            tabIndex={-1}
            style={{ "--who": person.color } as CSSProperties}
          >
            <div className="stage">
              {view === "Map" ? (
                <MapView
                  path={visitor.path.slice(0, index + 1)}
                  r={shown}
                  color={person.color}
                />
              ) : (
                <Suspense
                  fallback={<p className="loading">Building the hospital…</p>}
                >
                  <Scene
                    path={visitor.path.slice(0, index + 1)}
                    r={shown}
                    who={selected}
                    eye={view === "Eye level"}
                    next={playing ? visitor.path[index + 1] : undefined}
                    fallback={() => {
                      report("scene-unavailable");
                      show("Map");
                    }}
                  />
                </Suspense>
              )}
              <div className="views" role="group" aria-label="Scene view">
                {modes.map(({ label: mode, icon: Icon }) => (
                  <button
                    key={mode}
                    aria-pressed={view === mode}
                    onClick={() => show(mode)}
                  >
                    <Icon />
                    {mode}
                  </button>
                ))}
              </div>
              {view !== "Map" && (
                <small className="floor">
                  Level {rooms[here][1] < 260 ? 2 : 1}
                </small>
              )}
              {here === "J2" && view !== "Eye level" && (
                <div className="sign">
                  <small>The sign here</small>
                  {shown.side === "East" ? (
                    <>
                      <b>← Cancer Centre</b>
                      <b>Imaging →</b>
                    </>
                  ) : (
                    <>
                      <b>← Imaging</b>
                      <b>Cancer Centre →</b>
                    </>
                  )}
                </div>
              )}
            </div>
            <div className="playback">
              <button
                className="play"
                aria-label={playing ? "Pause" : "Replay"}
                disabled={!last}
                onClick={() => {
                  if (index === last) seek(0);
                  play(!playing);
                }}
              >
                {playing ? <Pause /> : <Play />}
              </button>
              <ol className="track" aria-label="Journey stops">
                {visitor.path.map((n, i) => (
                  <li
                    key={i}
                    className={
                      (i <= index ? "done" : "") +
                      (i === last ? (visitor.arrived ? " end" : " lost") : "")
                    }
                  >
                    <button
                      aria-current={index === i ? "step" : undefined}
                      onClick={() => {
                        play(false);
                        seek(i);
                      }}
                    >
                      <i>
                        {i === last && (visitor.arrived ? <Check /> : <X />)}
                      </i>
                      <span>
                        {i && rooms[visitor.path[i - 1]][2] === rooms[n][2]
                          ? "Level 2"
                          : rooms[n][2]}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          </section>
          <section
            className="results"
            aria-label="Results"
            style={{ "--who": person.color } as CSSProperties}
          >
            <div className="heading">
              <h2 aria-live="polite" className={score === 3 ? "good" : ""}>
                {score} of 3 arrived
              </h2>
              {prev && (
                <button
                  className="quiet"
                  aria-pressed={past}
                  onClick={() => {
                    toggle(!before);
                    restart();
                  }}
                >
                  {past ? "Back to current" : "Show before"}
                </button>
              )}
            </div>
            {past && (
              <p className="note">You’re viewing the earlier directions.</p>
            )}
            {dirty && !past && (
              <p className="note">
                You’ve edited the directions. Test them to update these results.
              </p>
            )}
            <div className="cases" role="group" aria-label="Choose a visitor">
              {shownResults.map((x, i) => (
                <button
                  key={i}
                  aria-pressed={selected === i}
                  onClick={() => {
                    select(i);
                    restart();
                  }}
                >
                  <Portrait who={i} />
                  <span>
                    <b>{people[i].name}</b>
                    <small>{people[i].about}</small>
                  </span>
                  <em className={x.arrived ? "good" : "bad"}>
                    {x.arrived ? <Check /> : <X />}
                    {outcome(x, shown, i).short}
                  </em>
                </button>
              ))}
            </div>
            <article>
              <h3>{detail.title}</h3>
              <p>{detail.why}</p>
              {visitor.phrase >= 0 && (
                <p>
                  Went wrong at <mark>{script(shown)[visitor.phrase]}</mark>
                </p>
              )}
              {visitor.rule === "NAME" && selected === 1 && same(shown, A) && (
                <Visitor />
              )}
            </article>
            {!sample && !past && score < 3 && !dirty && (
              <div className="suggest">
                {canRepair ? (
                  <>
                    <h3>Fix that gets all three there</h3>
                    <p>
                      Send everyone by the {repair.side} Lift, and call it
                      “Cancer Centre” like the sign does.
                    </p>
                    <button className="primary" onClick={() => test(repair)}>
                      Apply fix and retest
                    </button>
                  </>
                ) : (
                  <>
                    <h3>Better wording can’t fix this</h3>
                    <p>
                      With both lifts closed there is no step-free route. Ask
                      facilities for one before sending anyone.
                    </p>
                  </>
                )}
              </div>
            )}
            {share && !sample && score === 3 && (
              <button
                className="quiet"
                onClick={() => {
                  const link = location.origin + "/?sample=" + share;
                  navigator.clipboard
                    .writeText(link)
                    .then(() => copy(true))
                    .catch(() => window.open(link, "_blank", "noopener"));
                }}
              >
                <Link /> {copied ? "Link copied" : "Copy link to this result"}
              </button>
            )}
          </section>
        </div>
        <div className="more">
          {prev && (
            <section aria-label="Compare runs">
              <div className="heading">
                <h2>What changed</h2>
                <select
                  aria-label="Compare with run"
                  value={compare >= history.length - 1 ? -1 : compare}
                  onChange={(e) => pick(Number(e.target.value))}
                >
                  <option value={-1}>Since the previous test</option>
                  {history.slice(0, -1).map((h, i) => (
                    <option key={i} value={i}>
                      Since test {i + 1}:{" "}
                      {h.transport === "Stairs" ? "stairs" : h.side + " Lift"},
                      “{h.sign}”
                    </option>
                  ))}
                </select>
              </div>
              <table>
                <thead>
                  <tr>
                    <th scope="col">Visitor</th>
                    <th scope="col">Before</th>
                    <th scope="col">Now</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((x, i) => (
                    <tr key={i}>
                      <th scope="row">{people[i].name}</th>
                      <td className={prev[i].arrived ? "good" : "bad"}>
                        {outcome(prev[i], baseline, i).short}
                      </td>
                      <td className={x.arrived ? "good" : "bad"}>
                        {outcome(x, r, i).short}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p>
                {arrivals(prev)} → {arrivals(results)} arrivals. The separate
                route to Pharmacy works for {pharmacy} of 3.
              </p>
            </section>
          )}
          {!sample && clientId && import.meta.env.VITE_CONVEX_URL && (
            <section aria-label="Team review">
              <h2>Team review</h2>
              <p>
                Hospital staff can approve or flag tested directions before
                anyone uses them.
              </p>
              <Suspense fallback={<p>Checking sign-in…</p>}>
                <Review
                  revision={r}
                  load={(revision) => {
                    set(revision);
                    goTo("directions");
                  }}
                />
              </Suspense>
            </section>
          )}
        </div>
        <footer>
          Linden Hospital and its visitors are fictional. Results cover these
          modeled routes only and don’t certify real-world access.
        </footer>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
