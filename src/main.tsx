import { useRuns } from "./storage";
import Speech from "./Speech";
import { report } from "./diagnostics";
import { clientId } from "./provider";
import { Dots, Portrait, people, quote } from "./Visitor";
import Lost from "./Lost";
import Codes, { Posters, countAt } from "./Reports";
import { handout, languages, type Language } from "./handout";
import Menu from "./Menu";
import MapView from "./Map";
import "@fontsource-variable/atkinson-hyperlegible-next";
import {
  ArrowUpRight,
  Building2,
  Check,
  Ellipsis,
  Eye,
  Files,
  Link,
  Map as MapIcon,
  Mic,
  Pause,
  Play,
  Printer,
  QrCode,
  RotateCcw,
  Undo2,
  Users,
  Volume2,
  X,
} from "lucide-react";
import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createRoot } from "react-dom/client";
import {
  examples,
  fromLink,
  goal,
  places,
  presets,
  repair,
  run,
  same,
  script,
  toLink,
  type Node,
  type Place,
  type Revision,
  type Side,
} from "./domain";
import "./style.css";
const Review = lazy(() => import("./Review"));
const Batch = lazy(() => import("./Batch"));
const Why = lazy(() => import("./Why"));
const PlanPage = lazy(() => import("./Building"));
const Scene = lazy(() => import("./Scene"));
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
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const END = 100;
type Result = ReturnType<typeof run>[number];
const arrivals = (results: Result[]) => results.filter((x) => x.arrived).length;
/** The outcome in a word or two, and one sentence of why. */
function outcome(x: Result, r: Revision, who: number): [string, string] {
  const place = places[goal(r)],
    end = places[x.path.at(-1) as Place]?.sign,
    sign = r.sign.trim();
  switch (x.rule) {
    case "ARRIVED":
      return [
        "Arrived",
        !r.alias &&
        who === 0 &&
        place.name !== place.sign &&
        sign !== place.sign
          ? `Sofia already knows ${place.name} is signed ${place.sign}.`
          : "",
      ];
    case "NAME":
      return [
        "Lost",
        `The directions say “${sign}”. The sign says “${place.sign}”.`,
      ];
    case "CORRIDOR":
      return ["Lost", `Nothing in the east corridor points to ${place.name}.`];
    case "STEPS":
      return ["Stairs", "There is no step-free way up in these directions."];
    case "CLOSED":
      return ["Lift closed", `The ${r.side} Lift is out of order.`];
    case "WRONG":
      return ["Wrong clinic", `These signs lead to ${end}.`];
    default:
      return ["Stuck", x.reason];
  }
}
/** Which direction a visitor is following when they reach a stop. */
function lineAt(path: Node[], i: number, count: number) {
  const n = path[i];
  if (i === 0) return -1;
  if (n === "west" || n === "east") return 0;
  if (Object.hasOwn(places, n)) return count - 1;
  return path.slice(0, i + 1).includes("J2") ? 2 : 1;
}
/** What a patient takes home. Only appears on paper. */
function Sheet({
  r,
  path,
  lang,
}: {
  r: Revision;
  path: Node[];
  lang: Language;
}) {
  const { title, called, lines, help } = handout(r, lang);
  return (
    <article className="sheet" lang={lang}>
      <p>Linden Hospital</p>
      <h1>{title}</h1>
      {called && <p>{called}</p>}
      <ol>
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
      <MapView path={path} r={r} color="#005c42" />
      <p>{help}</p>
      <small>Fictional hospital. Tested with Wayward.</small>
    </article>
  );
}
const titles = {
  speech: "Use a recording",
  batch: "Test many letters",
  codes: "“I’m lost” codes",
  review: "Team review",
};
function hush() {
  document.querySelectorAll("audio").forEach((a) => a.pause());
}
/** Plays clips one after another and reports which one is speaking. */
function useVoice() {
  const [speaking, set] = useState("");
  const audio = useRef<HTMLAudioElement>(null);
  function stop() {
    audio.current?.pause();
    set("");
  }
  function say(id: string, clips: string[]) {
    hush();
    if (speaking === id) return stop();
    // A clip with no sound files is a video that plays itself.
    if (!clips.length) return set(id);
    const a = audio.current!;
    let next = 0;
    a.onended = () => {
      if (next === clips.length) return set("");
      a.src = clips[next++];
      a.play().catch(() => set(""));
    };
    set(id);
    a.onended(new Event("ended"));
  }
  return { speaking, say, stop, player: <audio ref={audio} preload="none" /> };
}
function App() {
  const code = new URLSearchParams(location.search).get("sample") || "";
  const [sample] = useState(() =>
    Object.hasOwn(presets, code)
      ? presets[code as keyof typeof presets]
      : fromLink(location.hash),
  );
  const { history, latest, reports, add, reset, status } = useRuns(sample);
  const [step, seek] = useState(calm ? END : 0),
    [playing, play] = useState(!calm),
    [selected, select] = useState(1),
    [eye, look] = useState(false),
    [flat, flatten] = useState(false),
    [more, open] = useState(false),
    [panel, show] = useState<keyof typeof titles | "">(
      // Signing in comes back here, so carry on where they left off.
      location.pathname === "/callback" ? "review" : "",
    ),
    [lang, speak] = useState<Language>("en"),
    [copied, copy] = useState(false);
  const { speaking, say, stop, player } = useVoice();
  const dialog = useRef<HTMLDialogElement>(null),
    extra = useRef<HTMLDivElement>(null);
  const r = history[history.length - 1],
    to = goal(r),
    place = places[to],
    results = latest ?? run(r),
    score = arrivals(results),
    fix = repair(r),
    lines = script(r),
    visitor = results[selected],
    person = people[selected],
    voice = quote(visitor.rule, selected, r),
    talk = voice.clip ? "clip" : "quote",
    why = outcome(visitor, r, selected)[1],
    before = history
      .slice(0, -1)
      .filter((h) => goal(h) === to && !same(h, r))
      .at(-1);
  const last = Math.max(...results.map((x) => x.path.length - 1)),
    mine = visitor.path.length - 1,
    now = Math.min(step, mine),
    current = lineAt(
      visitor.path,
      Math.min(playing ? now + 1 : now, mine),
      lines.length,
    ),
    settled = step >= mine;
  useEffect(() => {
    if (!playing) return;
    if (step >= last) return play(false);
    const timer = setTimeout(() => seek(step + 1), 900);
    return () => clearTimeout(timer);
  }, [step, playing, last]);
  useEffect(() => {
    // A link opened in this tab changes only the fragment, so load it afresh.
    const load = () => fromLink(location.hash) && location.reload();
    addEventListener("hashchange", load);
    return () => removeEventListener("hashchange", load);
  }, []);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => copy(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  useEffect(() => {
    if (panel) dialog.current!.showModal();
    else dialog.current?.close();
  }, [panel]);
  useEffect(() => {
    if (!more) return;
    const away = (e: Event) => {
      if (
        e instanceof KeyboardEvent
          ? e.key === "Escape"
          : !extra.current!.contains(e.target as Element)
      )
        open(false);
    };
    addEventListener("pointerdown", away);
    addEventListener("keydown", away);
    return () => {
      removeEventListener("pointerdown", away);
      removeEventListener("keydown", away);
    };
  }, [more]);
  // Each department's latest directions, checked against today's lifts.
  const board = everywhere.map((p) => {
    const saved = history.filter((h) => goal(h) === p).at(-1) ?? examples(p).A,
      today = { ...saved, closed: r.closed };
    return { to: p, r: today, results: run(today), fix: repair(today) };
  });
  const fixable = board.filter((x) => arrivals(x.results) < 3 && x.fix);
  function restart() {
    seek(calm ? END : 0);
    play(!calm);
  }
  function test(next: Revision, always = false) {
    stop();
    look(false);
    if (always || !same(next, r)) add(next);
    // Stay with the current visitor unless someone else is the one who fails.
    const outcomes = run(next);
    if (outcomes[selected].arrived) {
      const failed = outcomes.findIndex((x) => !x.arrived);
      if (failed >= 0) select(failed);
    }
    restart();
  }
  function see(revision: Revision) {
    show("");
    test(revision);
  }
  const change = (update: Partial<Revision>) => test({ ...r, ...update });
  function flip(side: Side) {
    change({
      closed: r.closed.includes(side)
        ? r.closed.filter((s) => s !== side)
        : [...r.closed, side],
    });
  }
  function fixAll() {
    for (const x of fixable) if (x.to !== to) add(x.fix!);
    // Finish on the department being viewed.
    test(score < 3 && fix ? fix : r, true);
  }
  function share() {
    const link = location.origin + "/#" + toLink(r);
    navigator.clipboard
      .writeText(link)
      .then(() => copy(true))
      .catch(() => window.open(link, "_blank", "noopener"));
  }
  const word = (
    label: string,
    value: string,
    options: [string, string][],
    pick: (v: string) => void,
  ) =>
    sample || options.length < 2 ? (
      <b>{options.find(([v]) => v === value)?.[1]}</b>
    ) : (
      <Menu
        look="word"
        label={label}
        value={value}
        options={options.map(([v, text]) => ({ value: v, label: text }))}
        pick={pick}
      />
    );
  const names = [...new Set([place.name, place.sign, r.sign])];
  const walk = lines.find((line) => line.startsWith("Continue"));
  const steps: ReactNode[] = [
    <>
      Go{" "}
      {word(
        "Corridor",
        r.side,
        [
          ["East", "east"],
          ["West", "west"],
        ],
        (side) => change({ side: side as Side }),
      )}
    </>,
    to !== "pharmacy" && (
      <>
        Take{" "}
        {word(
          "Way up",
          r.transport,
          [
            ["Stairs", "the stairs"],
            ["Lift", r.side + " Lift"],
          ],
          (v) => change({ transport: v as Revision["transport"] }),
        )}
      </>
    ),
    walk?.slice(0, -1),
    <>
      Follow signs for{" "}
      {word(
        "Name on the sign",
        r.sign,
        names.map((n) => [n, n]),
        (sign) =>
          change({ sign, alias: sign === place.sign && sign !== place.name }),
      )}
    </>,
  ].filter(Boolean);
  return (
    <>
      <div className="app" style={{ "--who": person.color } as CSSProperties}>
        <header>
          <a className="brand" href="/">
            <span>
              <ArrowUpRight />
            </span>
            Wayward
          </a>
          {!sample && status === "Local" && import.meta.env.VITE_CONVEX_URL && (
            <small>Offline. Saved on this device.</small>
          )}
          <a className="about" href="/why">
            Why it matters
          </a>
          {sample ? (
            <a className="button" href="/">
              Try it yourself
            </a>
          ) : (
            <div className="extra" ref={extra}>
              <button
                className="icon"
                aria-label="More"
                aria-expanded={more}
                onClick={() => open(!more)}
              >
                <Ellipsis />
              </button>
              {more && (
                <div className="menu" onClick={() => open(false)}>
                  <button onClick={() => show("speech")}>
                    <Mic /> Use a recording
                  </button>
                  <button onClick={() => show("batch")}>
                    <Files /> Test many letters
                  </button>
                  <button onClick={() => show("codes")}>
                    <QrCode /> “I’m lost” codes
                  </button>
                  <a className="button" href="/plan">
                    <MapIcon /> Your own building
                  </a>
                  <button onClick={share}>
                    <Link /> Copy link
                  </button>
                  {clientId && import.meta.env.VITE_CONVEX_URL && (
                    <button onClick={() => show("review")}>
                      <Users /> Team review
                    </button>
                  )}
                  <button
                    onClick={() => {
                      stop();
                      reset();
                      look(false);
                      select(1);
                      restart();
                    }}
                  >
                    <RotateCcw /> Start over
                  </button>
                </div>
              )}
            </div>
          )}
        </header>
        <main>
          <section className="stage" aria-label="Hospital">
            <h1>
              Can they find{" "}
              <span className="nowrap">
                {sample ? (
                  <b className="plain">{place.name}</b>
                ) : (
                  <Menu
                    look="plate"
                    label="Department"
                    value={to}
                    options={board.map((x) => ({
                      value: x.to,
                      label: places[x.to].name,
                      extra: <Dots results={x.results} />,
                    }))}
                    pick={(v) => test(board.find((x) => x.to === v)!.r)}
                    footer={(close) =>
                      fixable.length > 0 && (
                        <button
                          className="all"
                          onClick={() => {
                            close();
                            fixAll();
                          }}
                        >
                          {fixable.length > 1
                            ? `Fix all ${fixable.length}`
                            : `Fix ${places[fixable[0].to].name}`}
                        </button>
                      )
                    }
                  />
                )}
                ?
              </span>
            </h1>
            {flat ? (
              <div className="flat">
                <MapView
                  path={visitor.path.slice(0, now + 1)}
                  r={r}
                  color={person.color}
                />
                {!sample &&
                  (["West", "East"] as Side[]).map((side) => (
                    <button
                      key={side}
                      className="tag lift"
                      role="switch"
                      aria-checked={!r.closed.includes(side)}
                      onClick={() => flip(side)}
                    >
                      {side} Lift
                      <i />
                    </button>
                  ))}
              </div>
            ) : (
              <>
                <Suspense fallback={<div className="scene" />}>
                  <Scene
                    r={r}
                    paths={results.map((x) => x.path)}
                    arrived={results.map((x) => x.arrived)}
                    who={selected}
                    step={step}
                    playing={playing}
                    eye={eye}
                    toggle={sample ? undefined : flip}
                    lost={(at) => countAt(reports, at)}
                    fallback={() => {
                      report("scene-unavailable");
                      flatten(true);
                    }}
                  />
                </Suspense>
                <button
                  className="look"
                  aria-pressed={eye}
                  onClick={() => {
                    play(false);
                    if (!eye) seek(END);
                    look(!eye);
                  }}
                >
                  {eye ? <Building2 /> : <Eye />}
                  {eye ? "Whole building" : `${person.name}’s view`}
                </button>
              </>
            )}
          </section>
          <section className="told" aria-label="Directions">
            <button
              className="play"
              aria-label={playing ? "Pause" : "Replay"}
              onClick={() => {
                look(false);
                if (!playing && step >= last) seek(0);
                play(!playing);
              }}
            >
              {playing ? <Pause /> : <Play />}
            </button>
            <ol>
              {steps.map((text, i) => {
                const wrong = settled && visitor.phrase === i,
                  done =
                    i < current ||
                    (settled && (visitor.arrived || i < visitor.phrase));
                return (
                  <li
                    key={i}
                    className={
                      wrong
                        ? "wrong"
                        : done
                          ? "done"
                          : i === current
                            ? "now"
                            : ""
                    }
                  >
                    <i>{wrong ? <X /> : done ? <Check /> : i + 1}</i>
                    <span>{text}</span>
                  </li>
                );
              })}
            </ol>
            {lines.every((line) => voiced.has(line)) && (
              <button
                className="icon"
                aria-label={
                  speaking === "all" ? "Stop" : "Listen to the directions"
                }
                title="Listen"
                onClick={() => say("all", lines.map(clipFor))}
              >
                {speaking === "all" ? <Pause /> : <Volume2 />}
              </button>
            )}
          </section>
          <section className="results" aria-label="Results">
            <h2 aria-live="polite" className={score === 3 ? "good" : ""}>
              {score} of 3 arrived
            </h2>
            <div className="cases" role="group" aria-label="Choose a visitor">
              {results.map((x, i) => (
                <button
                  key={i}
                  aria-pressed={selected === i}
                  style={{ "--who": people[i].color } as CSSProperties}
                  onClick={() => {
                    stop();
                    select(i);
                    look(false);
                    seek(END);
                    play(false);
                  }}
                >
                  <Portrait who={i} />
                  <span>
                    <b>{people[i].name}</b>
                    <small>{people[i].about}</small>
                  </span>
                  <em className={x.arrived ? "good" : "bad"}>
                    {x.arrived ? <Check /> : <X />}
                    {outcome(x, r, i)[0]}
                  </em>
                </button>
              ))}
            </div>
            {voice.clip && speaking === "clip" && (
              <video
                className="clip"
                src={`/voice/${voice.voice}.mp4`}
                autoPlay
                playsInline
                onEnded={stop}
                onError={stop}
              />
            )}
            {voice.voice ? (
              <blockquote>
                “{voice.text}”
                <button
                  className="icon"
                  aria-label={
                    speaking === talk ? "Stop" : "Hear " + person.name
                  }
                  title={"Hear " + person.name}
                  onClick={() =>
                    say(talk, voice.clip ? [] : [`/voice/${voice.voice}.mp3`])
                  }
                >
                  {speaking === talk ? <Pause /> : <Volume2 />}
                </button>
              </blockquote>
            ) : (
              why && <p className="why">{why}</p>
            )}
            {score < 3 && !sample ? (
              fix ? (
                <button className="primary" onClick={() => test(fix)}>
                  Fix the directions
                </button>
              ) : (
                <p className="stop">
                  No wording can fix this. There’s no step-free way up until a
                  lift reopens.
                </p>
              )
            ) : (
              score === 3 && (
                <button className="primary" onClick={() => print()}>
                  <Printer /> Print for patients
                </button>
              )
            )}
            {score === 3 && (
              <p className="hint">
                Printed in{" "}
                <Menu
                  look="word"
                  label="Language"
                  value={lang}
                  options={Object.entries(languages).map(([value, t]) => ({
                    value,
                    label: t.label,
                  }))}
                  pick={(v) => speak(v as Language)}
                />
                {lang !== "en" &&
                  " Ask a translator to check it before patients see it."}
              </p>
            )}
            {!sample && score === 3 && !r.closed.length && (
              <p className="hint">Now try switching off a lift.</p>
            )}
            {before && !sample && (
              <button className="quiet" onClick={() => test(before)}>
                <Undo2 /> Undo
              </button>
            )}
          </section>
        </main>
        <footer>Linden Hospital is fictional.</footer>
      </div>
      <p className="toast" role="status">
        {copied && "Link copied"}
      </p>
      {player}
      <dialog
        ref={dialog}
        onClose={() => {
          show("");
          if (location.pathname === "/callback")
            window.history.replaceState(null, "", "/");
        }}
        aria-label={panel ? titles[panel] : undefined}
        onClick={(e) => e.target === dialog.current && show("")}
      >
        {panel && (
          <div>
            <button
              className="icon close"
              aria-label="Close"
              onClick={() => show("")}
            >
              <X />
            </button>
            <h2>{titles[panel]}</h2>
            <Suspense fallback={<p>One moment…</p>}>
              {panel === "speech" ? (
                <Speech
                  current={r}
                  apply={(update) => {
                    show("");
                    change(update);
                  }}
                />
              ) : panel === "codes" ? (
                <Codes reports={reports} />
              ) : panel === "batch" ? (
                <Batch closed={r.closed} open={see} />
              ) : (
                <Review revision={r} load={see} />
              )}
            </Suspense>
          </div>
        )}
      </dialog>
      {panel === "codes" && reports ? (
        <Posters reports={reports} />
      ) : (
        score === 3 && <Sheet r={r} path={results[2].path} lang={lang} />
      )}
    </>
  );
}
const page = location.pathname.replace(/\/$/, "");
createRoot(document.getElementById("root")!).render(
  page === "/lost" ? (
    <Lost />
  ) : page === "/why" ? (
    <Suspense>
      <Why />
    </Suspense>
  ) : page === "/plan" ? (
    <Suspense>
      <PlanPage />
    </Suspense>
  ) : (
    <App />
  ),
);
