import { useRuns } from "./storage";
import Speech from "./Speech";
import { report } from "./diagnostics";
import { clientId } from "./provider";
import Visitor from "./Visitor";
const Review = lazy(() => import("./Review"));
import "@fontsource-variable/manrope";
import {
  Route,
  Play,
  Pause,
  Volume2,
  RotateCcw,
  Box,
  Eye,
  Map as MapIcon,
  SlidersHorizontal,
  ArrowRight,
  ChevronRight,
  ChevronsUp,
  Layers,
  MapPin,
  CircleCheck,
  CircleAlert,
  Footprints,
} from "lucide-react";
import { lazy, Suspense, useEffect, useState } from "react";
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
const Scene = lazy(() => import("./Scene"));
function MapView({ path, r }: { path: Node[]; r: Revision }) {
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
            {i ? "01  LOBBY" : "02  CLINICS"}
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
        stroke="#008269"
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
              fill={
                closed ? "#ba422e" : path.includes(n) ? "#008269" : "#83958b"
              }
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
const labels = ["Original", "Repaired", "East closed", "Detour", "Both closed"];
const modes = [
  { label: "Model", icon: Box },
  { label: "Eye level", icon: Eye },
  { label: "Map", icon: MapIcon },
];
function goTo(id: string) {
  const target = document.getElementById(id);
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: "start" });
}
function App() {
  const code = new URLSearchParams(location.search).get("sample") || "";
  const sample = Object.hasOwn(presets, code)
    ? presets[code as keyof typeof presets]
    : undefined;
  const { history, latest, add, reset, status } = useRuns(sample);
  const [view, show] = useState("Model"),
    [playing, play] = useState(false),
    [compare, pick] = useState(-1);
  const [edits, set] = useState<Revision | null>(null),
    [selected, select] = useState(1),
    [step, seek] = useState(100);
  const r = history[history.length - 1],
    draft = edits ?? r,
    results = latest ?? run(r),
    active = results[selected],
    baseline =
      history[
        Math.min(compare < 0 ? history.length - 2 : compare, history.length - 2)
      ],
    prev = baseline ? run(baseline) : null;
  const [before, toggle] = useState(false);
  const shown = before && baseline ? baseline : r;
  const visitor = before && prev ? prev[selected] : active;
  useEffect(() => {
    if (!playing) return;
    if (step >= visitor.path.length - 1) {
      play(false);
      return;
    }
    const timer = setTimeout(() => seek(step + 1), 900);
    return () => clearTimeout(timer);
  }, [step, playing, visitor.path.length]);
  const here = visitor.path[Math.min(step, visitor.path.length - 1)];
  const issues = [
    ...new Set(results.filter((x) => !x.arrived).map((x) => x.rule)),
  ];

  const same = (a: Revision, b: Revision) =>
    a.alias === b.alias &&
    a.transport === b.transport &&
    a.side === b.side &&
    a.sign === b.sign &&
    a.closed.join() === b.closed.join();
  const dirty = !same(r, draft);
  const repair: Revision = {
    ...B,
    closed: draft.closed,
    side: draft.closed.includes("East") ? "West" : "East",
  };
  const canRepair = run(repair).every((result) => result.arrived);
  const beforeScore = prev?.filter((result) => result.arrived).length;
  const share = Object.entries(presets).find(([, v]) => same(v, r))?.[0];
  function test(next: Revision) {
    set(null);
    add(next);
    toggle(false);
    play(false);
    seek(100);
    const failed = run(next).findIndex((x) => !x.arrived);
    if (failed >= 0) select(failed);
    if (window.matchMedia("(max-width: 850px)").matches) goTo("journey");
  }
  function patch(update: Partial<Revision>) {
    set({ ...draft, ...update });
  }
  const index = Math.min(step, visitor.path.length - 1);
  const score = results.filter((x) => x.arrived).length;
  return (
    <>
      <a className="skip" href="#journey">
        Skip to simulation
      </a>
      <header>
        <b>
          <Route /> Wayward
        </b>
        <span>
          Linden Hospital <ChevronRight size={14} /> Simulation studio
        </span>
        <small className="connection">{status}</small>
        {sample ? (
          <a href="/">Open studio</a>
        ) : (
          <button
            onClick={() => {
              set(null);
              reset();
              toggle(false);
              play(false);
              pick(-1);
              select(1);
              seek(100);
            }}
          >
            <RotateCcw /> Reset demo
          </button>
        )}
      </header>
      <main>
        <small className="eyebrow">
          <MapPin size={14} /> Linden Hospital · Outpatient arrivals
        </small>
        <h1>
          Reception <ArrowRight aria-label="to" /> Oncology
        </h1>
        <p className="intro">
          Can a first-time visitor find the clinic using only the letter and the
          receptionist’s directions?
        </p>
        {!sample && (
          <nav aria-label="Test scenarios">
            {Object.values(presets).map((v, i) => (
              <button key={i} aria-pressed={same(v, r)} onClick={() => test(v)}>
                <span>{"ABCDE"[i]}</span>
                {labels[i]}
              </button>
            ))}
          </nav>
        )}
        <div className="grid">
          {sample ? (
            <aside id="directions" tabIndex={-1}>
              <small>READ-ONLY SAMPLE {code}</small>
              <h2>Reception script</h2>
              {script(r).map((line) => (
                <p key={line}>{line}</p>
              ))}
              <p>Closed lifts · {r.closed.join(", ") || "None"}</p>
            </aside>
          ) : (
            <aside id="directions" tabIndex={-1}>
              <h2>
                <SlidersHorizontal size={18} /> Test directions
              </h2>
              <small>APPOINTMENT LETTER</small>
              <p>
                Oncology {draft.alias ? "(signed Cancer Centre) " : ""}· Level 2
              </p>
              <label>
                <input
                  type="checkbox"
                  checked={draft.alias}
                  onChange={(e) => patch({ alias: e.target.checked })}
                />{" "}
                Include posted name
              </label>
              <hr />
              <small>RECEPTION SCRIPT</small>
              <div className="pair">
                <label>
                  Corridor
                  <select
                    value={draft.side}
                    onChange={(e) => patch({ side: e.target.value as Side })}
                  >
                    <option>East</option>
                    <option>West</option>
                  </select>
                </label>
                <label>
                  Take
                  <select
                    value={draft.transport}
                    onChange={(e) =>
                      patch({
                        transport: e.target.value as Revision["transport"],
                      })
                    }
                  >
                    <option>Stairs</option>
                    <option>Lift</option>
                  </select>
                </label>
              </div>
              <label>
                Follow signs for
                <input
                  type="text"
                  maxLength={70}
                  value={draft.sign}
                  onChange={(e) => patch({ sign: e.target.value })}
                />
              </label>
              <Speech apply={patch} />
              <hr />
              <small>BUILDING CONDITIONS</small>
              {(["East", "West"] as Side[]).map((side) => (
                <label key={side}>
                  <input
                    type="checkbox"
                    checked={draft.closed.includes(side)}
                    onChange={(e) =>
                      patch({
                        closed: e.target.checked
                          ? [...draft.closed, side]
                          : draft.closed.filter((s) => s !== side),
                      })
                    }
                  />{" "}
                  {side} Lift closed
                </label>
              ))}
              <button className="go" onClick={() => test(draft)}>
                Test directions <ArrowRight />
              </button>
              <button
                className="fix"
                onClick={() => patch(repair)}
                disabled={!canRepair}
              >
                Draft step-free revision
              </button>
              {!canRepair && (
                <p role="status">
                  Neither lift is available. Ask facilities for a confirmed
                  step-free route.
                </p>
              )}
              {dirty && (
                <div role="status" className="pending">
                  <small>UNTESTED DRAFT</small>
                  <p>{script(draft).join(" ")}</p>
                  <button onClick={() => set(null)}>Discard changes</button>
                </div>
              )}
              {share && (
                <a href={"?sample=" + share} target="_blank" rel="noreferrer">
                  Open shareable sample {share} ↗
                </a>
              )}
            </aside>
          )}
          <section id="journey" aria-label="Journey simulation" tabIndex={-1}>
            <div className="heading">
              <h2>
                <Footprints size={19} /> {before && prev ? "Before · " : ""}Run{" "}
                {before && prev
                  ? compare < 0
                    ? history.length - 1
                    : compare + 1
                  : history.length}
              </h2>
              <a href="#directions" className="mobile-jump">
                <SlidersHorizontal size={14} />
                {sample ? "Script" : "Edit"}
              </a>
              <strong aria-live="polite">
                {before && prev ? prev.filter((x) => x.arrived).length : score}
                /3 arrived
              </strong>
            </div>
            <div className="cases" role="group" aria-label="Visitor profiles">
              {(before && prev ? prev : results).map((x, i) => (
                <button
                  key={i}
                  className={x.arrived ? "passed" : "stopped"}
                  aria-pressed={selected === i}
                  onClick={() => {
                    play(false);
                    select(i);
                    seek(100);
                  }}
                >
                  {x.profile}
                  <em>
                    {x.arrived ? <CircleCheck /> : <CircleAlert />}
                    {x.arrived
                      ? "Arrived"
                      : x.rule === "REVIEW"
                        ? "Review"
                        : "Blocked"}
                    {prev && prev[i].arrived !== x.arrived
                      ? x.arrived
                        ? " · Fixed"
                        : " · New"
                      : ""}
                  </em>
                </button>
              ))}
            </div>
            <div className="tools views" role="group" aria-label="Scene view">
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
              <small>
                <Layers size={14} />
                {rooms[here][1] < 260 ? "02 CLINICS" : "01 LOBBY"}
              </small>
            </div>
            {view === "Map" ? (
              <MapView path={visitor.path.slice(0, index + 1)} r={shown} />
            ) : (
              <Suspense fallback={<p>Preparing the floor…</p>}>
                <Scene
                  path={visitor.path.slice(0, index + 1)}
                  r={shown}
                  eye={view === "Eye level"}
                  next={playing ? visitor.path[index + 1] : undefined}
                  fallback={() => {
                    report("scene-unavailable");
                    show("Map");
                  }}
                />
              </Suspense>
            )}
            {here === "J2" && (
              <div className="sign">
                {shown.side === "East"
                  ? "← Cancer Centre　 |　 Imaging →"
                  : "← Imaging　 |　 Cancer Centre →"}
              </div>
            )}
            <div className="tools playback">
              <button
                disabled={visitor.path.length === 1}
                onClick={() => {
                  if (index === visitor.path.length - 1) seek(0);
                  play(!playing);
                }}
              >
                {playing ? <Pause /> : <Play />}
                {playing ? "Pause" : "Replay"}
              </button>
              {prev && (
                <button aria-pressed={before} onClick={() => toggle(!before)}>
                  {before
                    ? "Showing before · Return to current"
                    : "Show before"}
                </button>
              )}
              <small>
                {index + 1} / {visitor.path.length}
              </small>
            </div>
            <label>
              {visitor.profile} · {rooms[here][2]}
              <input
                type="range"
                min={0}
                max={visitor.path.length - 1}
                value={index}
                aria-valuetext={`Stop ${index + 1} of ${visitor.path.length}, ${rooms[here][2]}`}
                onChange={(e) => {
                  play(false);
                  seek(+e.target.value);
                }}
              />
            </label>
            <div className="track" role="group" aria-label="Journey stops">
              {visitor.path.map((n, i) => (
                <button
                  key={i}
                  aria-current={index === i ? "step" : undefined}
                  onClick={() => {
                    play(false);
                    seek(i);
                  }}
                >
                  {i + 1} · {rooms[n][2]}
                  {["E", "W", "S"].includes(n) ? " · L2" : ""}
                </button>
              ))}
            </div>
            <article>
              <small>
                {visitor.profile.toUpperCase()}　 /　{" "}
                {visitor.arrived
                  ? "ARRIVED"
                  : visitor.rule === "REVIEW"
                    ? "NEEDS REVIEW"
                    : "BLOCKED"}
              </small>
              <h2>{visitor.reason}</h2>
              {visitor.rule === "NAME" &&
                visitor.profile === "First-time" &&
                same(shown, A) && <Visitor />}
              <p>
                {script(shown).map((s, i) => (
                  <span key={i}>
                    {i === visitor.phrase ? <mark>{s}</mark> : s}{" "}
                  </span>
                ))}
              </p>
              {script(shown).map(
                (line, i) =>
                  line === script(A)[i] && (
                    <button
                      className="clip"
                      key={i}
                      onClick={() => {
                        document
                          .querySelectorAll("audio")
                          .forEach((a) => a.pause());
                        const a = document.getElementById(
                          "line" + i,
                        ) as HTMLAudioElement;
                        a.currentTime = 0;
                        void a.play().catch((error) => {
                          if (error.name !== "AbortError") a.controls = true;
                        });
                      }}
                    >
                      <Volume2 /> Line {i + 1}
                      <audio
                        preload="none"
                        id={"line" + i}
                        src={"/sample" + (i + 1) + ".wav"}
                      />
                    </button>
                  ),
              )}
              {!visitor.alternative && (
                <b>No confirmed route. Request facilities review.</b>
              )}
              {!sample &&
                !before &&
                !visitor.arrived &&
                !dirty &&
                canRepair && (
                  <div className="suggest">
                    <div>
                      <small>TESTED ALTERNATIVE · 3/3</small>
                      <p>
                        Take {repair.side} Lift and use the posted name “Cancer
                        Centre” in both sources.
                      </p>
                    </div>
                    <button onClick={() => test(repair)}>Apply & retest</button>
                  </div>
                )}
            </article>
            <p>
              Pharmacy control ·{" "}
              {profiles.filter((p) => simulate(r, p, true).arrived).length}/3
              arrived
            </p>
            <article>
              <small>CURRENT FINDINGS · {issues.length}</small>
              {issues.map((rule) => {
                const group = results.filter((x) => x.rule === rule);
                return (
                  <div className="issue" key={rule}>
                    <h3>{group[0].reason}</h3>
                    <p>{group.map((x) => x.profile).join(" · ")}</p>
                    <button
                      onClick={() => {
                        select(results.indexOf(group[0]));
                        toggle(false);
                        seek(100);
                        show("Eye level");
                        play(false);
                        goTo("journey");
                      }}
                    >
                      Inspect decision
                    </button>
                  </div>
                );
              })}
              {!issues.length && <p>All selected journeys reached Oncology.</p>}
              {!r.alias && (
                <p>
                  Source warning · The letter says Oncology. Sign S17 says
                  Cancer Centre.
                </p>
              )}
            </article>
            {prev && (
              <article>
                <small>COMPARE CURRENT RUN WITH</small>
                <h2>
                  {beforeScore} → {score} arrivals
                </h2>
                <select
                  aria-label="Compare with run"
                  value={compare >= history.length - 1 ? -1 : compare}
                  onChange={(e) => pick(Number(e.target.value))}
                >
                  <option value={-1}>Previous run</option>
                  {history.slice(0, -1).map((h, i) => (
                    <option key={i} value={i}>
                      Run {i + 1} · {h.side} {h.transport} · {h.sign}
                    </option>
                  ))}
                </select>
                {[baseline, r].map((h, i) => (
                  <p key={i}>
                    <b>{i ? "After" : "Before"}</b> · {h.side} {h.transport} ·{" "}
                    {h.sign} · {h.alias ? "Alias included" : "No alias"} ·{" "}
                    {h.closed.join(" + ") || "No lifts"} closed
                  </p>
                ))}
                {results.map((x, i) => (
                  <div className="diff" key={i}>
                    <b>{x.profile}</b>
                    <span>
                      {prev[i].rule} → {x.rule}
                    </span>
                  </div>
                ))}
              </article>
            )}
            {!sample && clientId && import.meta.env.VITE_CONVEX_URL && (
              <Suspense fallback={<p>Loading review…</p>}>
                <Review
                  revision={r}
                  load={(revision) => {
                    set(revision);
                    goTo("directions");
                  }}
                />
              </Suspense>
            )}
          </section>
        </div>
        <footer>
          <a href="#journey">
            <ChevronsUp size={16} /> Back to simulation
          </a>
          Fictional facility · Results describe these modeled routes only. No
          real-world access guarantee.
        </footer>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
