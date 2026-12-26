import { useRuns } from "./storage";
import Speech from "./Speech";
import { report } from "./diagnostics";
import { clientId } from "./provider";
import Visitor, { Portrait, people, quote } from "./Visitor";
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
  Printer,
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
  examples,
  fromLink,
  goal,
  places,
  presets,
  repair,
  same,
  signsAt,
  toLink,
  type Place,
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
/** Example situations as tabs, leaving out any that repeat for this destination. */
function situations(to: Place) {
  const { A, B, C, D, E } = examples(to);
  const tabs: [string, Revision][] = [
    ["Original directions", A],
    ["Clearer directions", B],
    [C.closed[0] + " Lift breaks", C],
    ["Reroute " + D.side.toLowerCase(), D],
    ["Both lifts break", E],
  ];
  return tabs.filter(([, r], i) => tabs.findIndex(([, x]) => same(x, r)) === i);
}
const everywhere = Object.keys(places) as Place[];
// Lines with a recorded voice. Any other wording stays text only.
const voiced = new Set(
  everywhere.flatMap((to) =>
    Object.values(examples(to)).flatMap((r) =>
      [r, { ...r, sign: places[to].name }].flatMap(script),
    ),
  ),
);
const clipFor = (line: string) =>
  "/voice/" + line.toLowerCase().replace(".", "").replaceAll(" ", "-") + ".mp3";
function way(r: Revision) {
  if (goal(r) === "pharmacy") return r.side + " corridor";
  return r.transport === "Stairs" ? "Stairs" : r.side + " Lift";
}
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
const arrivals = (results: Result[]) => results.filter((x) => x.arrived).length;
function outcome(x: Result, r: Revision, who: number) {
  const { name } = people[who],
    place = places[goal(r)],
    end = rooms[x.path[x.path.length - 1]][2],
    sign = r.sign.trim();
  switch (x.rule) {
    case "ARRIVED":
      return {
        short: "Arrived",
        title: name + " found " + place.name,
        why:
          !r.alias &&
          who === 0 &&
          place.name !== place.sign &&
          sign.toLowerCase() === place.name.toLowerCase()
            ? `Sofia already knows that ${place.name} is signed as ${place.sign}.`
            : "Every direction matched what " + name + " saw on the way.",
      };
    case "NAME":
      return {
        short: "Lost at the " + (x.path.at(-1) === "J2" ? "junction" : end),
        title: name + " can’t find the sign",
        why: `The directions say “${sign}”. The sign says “${place.sign}”.`,
      };
    case "CORRIDOR":
      return {
        short: "Wrong corridor",
        title: name + " is in the wrong corridor",
        why: `${place.name} is signed from the west corridor. Nothing in the east corridor mentions it.`,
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
        short: "Ended up in " + end,
        title: name + " is in the wrong clinic",
        why: `The signs in these directions lead to ${end}.`,
      };
    default:
      return {
        short: "Directions don’t work",
        title: name + " can’t follow this",
        why: x.reason,
      };
  }
}
/** What a patient takes home. Only appears on paper. */
function Sheet({ r, path }: { r: Revision; path: Node[] }) {
  const { name, sign } = places[goal(r)];
  return (
    <article className="sheet">
      <p>Linden Hospital</p>
      <h1>How to get to {name}</h1>
      {name !== sign && (
        <p>
          The signs call it <b>{sign}</b>.
        </p>
      )}
      <ol>
        {script(r).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
      <MapView path={path} r={r} color="#005c42" />
      <p>
        Lost? Any member of staff can help. Step-free all the way.
        {r.closed.length > 0 &&
          ` Avoids the ${r.closed.join(" and ")} Lift, which is out of order.`}
      </p>
      <small>Fictional hospital. Tested with Wayward.</small>
    </article>
  );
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
  const [sample] = useState(() =>
    Object.hasOwn(presets, code)
      ? presets[code as keyof typeof presets]
      : fromLink(location.hash),
  );
  const { history, latest, add, reset, status } = useRuns(sample);
  const [view, show] = useState("Model"),
    [playing, play] = useState(!calm),
    [step, seek] = useState(calm ? 100 : 0),
    [compare, pick] = useState(0);
  const [edits, set] = useState<Revision | null>(null),
    [selected, select] = useState(1),
    [before, toggle] = useState(false),
    [copied, copy] = useState(false);
  const r = history[history.length - 1],
    draft = edits ?? r,
    results = latest ?? run(r),
    to = goal(r),
    place = places[to],
    earlier = history
      .slice(0, -1)
      .filter((h) => goal(h) === to && !same(h, r))
      .reverse(),
    baseline = earlier[compare] ?? earlier[0],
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
    // A link opened in this tab changes only the fragment, so load it afresh.
    const open = () => fromLink(location.hash) && location.reload();
    addEventListener("hashchange", open);
    return () => removeEventListener("hashchange", open);
  }, []);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => copy(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  const dirty = !same(r, draft);
  const fix = repair(r),
    tabs = situations(sample ? "oncology" : to);
  // The latest directions for each destination, checked against today's lifts.
  const board = everywhere.map((p) => {
    const saved = history.filter((h) => goal(h) === p).at(-1) ?? examples(p).A,
      today = { ...saved, closed: r.closed };
    return { to: p, r: today, count: arrivals(run(today)), fix: repair(today) };
  });
  const fixable = board.filter((x) => x.count < 3 && x.fix);
  function restart() {
    seek(calm ? 100 : 0);
    play(!calm);
  }
  function test(next: Revision, always = false) {
    set(null);
    if (always || !same(next, r)) add(next);
    pick(0);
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
  function fixAll() {
    for (const x of fixable) if (x.to !== to) add(x.fix!);
    // Finish on the destination being viewed.
    test(score < 3 && fix ? fix : r, true);
  }
  function patch(update: Partial<Revision>) {
    set({ ...draft, ...update });
  }
  const lines = script(draft);
  const walk = lines.find((line) => line.startsWith("Continue"));
  const upstairs = to !== "pharmacy";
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
    upstairs && (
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
      </>
    ),
    walk?.slice(0, -1),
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
  ].filter(Boolean);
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
                pick(0);
                select(1);
                restart();
              }}
            >
              <RotateCcw /> Reset demo
            </button>
          )}
        </div>
        <h1>
          Can they find{" "}
          {sample ? (
            place.name
          ) : (
            <select
              aria-label="Destination"
              value={to}
              onChange={(e) =>
                test(board.find((x) => x.to === e.target.value)!.r)
              }
            >
              {everywhere.map((p) => (
                <option key={p} value={p}>
                  {places[p].name}
                </option>
              ))}
            </select>
          )}
          ?
        </h1>
        <p>
          Three simulated visitors follow your hospital’s directions word for
          word. See who gets lost, and which words did it.
        </p>
        {sample ? (
          <p className="shared">
            Shared test{code && " · " + tabs.find(([, v]) => same(v, r))?.[0]}
          </p>
        ) : (
          <nav aria-label="Example situations">
            {tabs.map(([name, v]) => (
              <button
                key={name}
                aria-pressed={same(v, r)}
                onClick={() => test(v)}
              >
                {name}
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
                    {voiced.has(lines[i]) && (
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
                          src={clipFor(lines[i])}
                        />
                      </span>
                    )}
                  </li>
                ))}
              </ol>
              {!sample && <Speech key={to} current={draft} apply={patch} />}
              <h2>The letter says</h2>
              <p className="letter">
                Your appointment is in <b>{place.name}</b>
                {draft.alias && (
                  <>
                    , signed as <b>{place.sign}</b>
                  </>
                )}
                , level {upstairs ? 2 : 1}.
              </p>
              {!sample && place.name !== place.sign && (
                <label className="check">
                  <input
                    type="checkbox"
                    checked={draft.alias}
                    onChange={(e) => patch({ alias: e.target.checked })}
                  />
                  Mention the name on the sign
                </label>
              )}
              {!draft.alias && place.name !== place.sign && (
                <p className="note">
                  <TriangleAlert /> The hospital’s sign says {place.sign}, not{" "}
                  {place.name}.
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
              {view !== "Eye level" &&
                (here === "J2" || signsAt(here).includes(place.sign)) && (
                  <div className="sign">
                    <small>The sign here</small>
                    {here !== "J2" ? (
                      <b>{place.sign}</b>
                    ) : shown.side === "East" ? (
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
              <Visitor {...quote(visitor.rule, selected, shown)} />
            </article>
            {!sample && !past && score < 3 && !dirty && (
              <div className="suggest">
                {fix ? (
                  <>
                    <h3>Fix that gets all three there</h3>
                    <p>
                      Send everyone{" "}
                      {upstairs
                        ? `by the ${fix.side} Lift`
                        : `down the ${fix.side.toLowerCase()} corridor`}
                      {place.name !== place.sign &&
                        `, and call it “${place.sign}” like the sign does`}
                      .
                    </p>
                    <button className="primary" onClick={() => test(fix)}>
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
            {!dirty && (
              <div className="tools">
                <button
                  className="quiet"
                  onClick={() => {
                    const link = location.origin + "/#" + toLink(shown);
                    navigator.clipboard
                      .writeText(link)
                      .then(() => copy(true))
                      .catch(() => window.open(link, "_blank", "noopener"));
                  }}
                >
                  <Link /> {copied ? "Link copied" : "Copy link"}
                </button>
                {score === 3 && (
                  <button className="quiet" onClick={() => print()}>
                    <Printer /> Print for patients
                  </button>
                )}
              </div>
            )}
          </section>
        </div>
        <div className="more">
          {!sample && (
            <section aria-label="Every destination">
              <div className="heading">
                <h2>Every destination</h2>
                {fixable.length > 0 && !dirty && (
                  <button onClick={fixAll}>
                    {fixable.length > 1
                      ? `Fix all ${fixable.length}`
                      : "Fix it"}
                  </button>
                )}
              </div>
              <p>
                {r.closed.length
                  ? `Checked with the ${r.closed.join(" and ")} Lift out of order.`
                  : "The directions each department sends out today."}
              </p>
              <ul className="board">
                {board.map((x) => (
                  <li key={x.to}>
                    <button
                      aria-current={x.to === to ? "true" : undefined}
                      onClick={() => {
                        test(x.r);
                        goTo("journey");
                      }}
                    >
                      <b>{places[x.to].name}</b>
                      <span>
                        {way(x.r)}, “{x.r.sign}”
                      </span>
                      <em className={x.count === 3 ? "good" : "bad"}>
                        {x.count === 3 ? <Check /> : <X />}
                        {x.count} of 3 arrive
                      </em>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {prev && (
            <section aria-label="Compare runs">
              <div className="heading">
                <h2>What changed</h2>
                {earlier.length > 1 && (
                  <select
                    aria-label="Compare with"
                    value={baseline === earlier[compare] ? compare : 0}
                    onChange={(e) => pick(Number(e.target.value))}
                  >
                    {earlier.map((h, i) => (
                      <option key={i} value={i}>
                        {i ? "Since" : "Since last test:"} {way(h)}, “{h.sign}”
                        {h.closed.length > 0 &&
                          `, ${h.closed.join(" and ")} closed`}
                      </option>
                    ))}
                  </select>
                )}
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
                {arrivals(prev)} → {arrivals(results)} arrivals
              </p>
            </section>
          )}
          {!sample && clientId && import.meta.env.VITE_CONVEX_URL && (
            <section aria-label="Team review">
              <div className="heading">
                <h2>Team review</h2>
              </div>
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
      {score === 3 && <Sheet r={shown} path={shownResults[2].path} />}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
