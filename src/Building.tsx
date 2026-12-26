import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Check,
  DoorOpen,
  ArrowUpDown,
  CornerUpRight,
  ImagePlus,
  Link2,
  MapPin,
  MousePointer2,
  Plus,
  RotateCcw,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import {
  better,
  example,
  follow,
  kinds,
  say,
  usual,
  valid,
  type Kind,
  type Plan,
} from "./plan";
import Menu from "./Menu";
import { people, Portrait } from "./Visitor";
const store = "wayward.plan";
const words = {
  ARRIVED: "Arrived",
  NAME: "Lost",
  STEPS: "Stairs",
  CLOSED: "Lift closed",
} as Record<string, string>;
const tools = [
  ["move", "Move", MousePointer2],
  ["start", kinds.start, DoorOpen],
  ["turn", kinds.turn, CornerUpRight],
  ["place", kinds.place, MapPin],
  ["lift", kinds.lift, ArrowUpDown],
  ["stairs", kinds.stairs, Stairs],
  ["join", "Connect", Link2],
] as const;
type Tool = (typeof tools)[number][0];
function Stairs() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    >
      <path d="M3 20h5v-5h5v-5h5V5h3" />
    </svg>
  );
}
function load(): Plan {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(store)!);
    if (valid(saved)) return saved;
  } catch {}
  return example;
}
/** Shrinks an image so the whole plan fits in this browser's storage. */
async function shrink(file: File) {
  const bitmap = await createImageBitmap(file),
    scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height)),
    canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const pen = canvas.getContext("2d")!;
  pen.fillStyle = "#fff";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return {
    image: canvas.toDataURL("image/jpeg", 0.8),
    ratio: canvas.height / canvas.width,
  };
}
const W = 1000;
/** Draw any building over its floor plan, then test it like Linden. */
export default function PlanPage() {
  const [plan, set] = useState(load),
    [past, remember] = useState<Plan[]>([]),
    [editing, edit] = useState(false),
    [tool, take] = useState<Tool>("move"),
    [chosen, choose] = useState(""),
    [target, aim] = useState(""),
    [fixed, fix] = useState(false),
    [who, select] = useState(1),
    [problem, warn] = useState("");
  const drag = useRef<{ id: string; moved: boolean } | null>(null);
  useEffect(() => {
    try {
      localStorage.setItem(store, JSON.stringify(plan));
      warn("");
    } catch {
      warn("This plan is too big to save here. Try smaller images.");
    }
  }, [plan]);
  function change(next: Plan) {
    remember([...past.slice(-30), plan]);
    set(next);
    fix(false);
  }
  const point = plan.points.find((p) => p.id === chosen),
    departments = plan.points.filter((p) => p.kind === "place"),
    goal =
      departments.find((p) => p.id === target) ??
      departments.find((p) => p.sign && p.sign !== p.name) ??
      departments[0],
    lifts = [
      ...new Set(
        plan.points.filter((p) => p.kind === "lift").map((p) => p.name),
      ),
    ],
    first = goal && usual(plan, goal.id),
    fixing = goal && better(plan, goal.id),
    directions = fixed && fixing ? fixing : first,
    results = directions ? follow(plan, directions) : [],
    score = results.filter((x) => x.arrived).length;
  const update = (patch: object) =>
    change({
      ...plan,
      points: plan.points.map((p) =>
        p.id === chosen ? { ...p, ...patch } : p,
      ),
    });
  function join(a: string, b: string) {
    const same = ([x, y]: [string, string]) =>
      (x === a && y === b) || (x === b && y === a);
    change({
      ...plan,
      links: plan.links.some(same)
        ? plan.links.filter((l) => !same(l))
        : [...plan.links, [a, b]],
    });
  }
  function add(floor: number, x: number, y: number) {
    if (tool === "move" || tool === "join") return choose("");
    const kind: Kind = tool,
      id = crypto.randomUUID(),
      // A shaft keeps its name, so the levels connect themselves.
      above = plan.points.find(
        (p) =>
          p.kind === kind &&
          p.floor !== floor &&
          !plan.points.some((q) => q.floor === floor && q.name === p.name),
      ),
      count = plan.points.filter((p) => p.kind === kind).length + 1;
    const name =
      (kind === "lift" || kind === "stairs") && above
        ? above.name
        : kind === "start"
          ? "Entrance"
          : `${kinds[kind]} ${count}`;
    change({
      ...plan,
      points: [
        // There is only one place to start from.
        ...plan.points.map((p) =>
          kind === "start" && p.kind === "start"
            ? { ...p, kind: "turn" as const }
            : p,
        ),
        { id, kind, floor, x, y, name },
      ],
      links:
        point && point.floor === floor
          ? [...plan.links, [point.id, id]]
          : plan.links,
    });
    choose(id);
  }
  function remove() {
    change({
      ...plan,
      points: plan.points.filter((p) => p.id !== chosen),
      links: plan.links.filter((l) => !l.includes(chosen)),
    });
    choose("");
  }
  async function picture(floor: number, file?: File) {
    if (!file) return;
    try {
      const next = await shrink(file);
      const floors = plan.floors.map((f, i) => (i === floor ? next : f));
      change(
        // The example's points mean nothing on someone else's building.
        plan === example ||
          JSON.stringify(plan.points) === JSON.stringify(example.points)
          ? { floors, points: [], links: [], closed: [] }
          : { ...plan, floors },
      );
      choose("");
      take("start");
    } catch {
      warn("That file isn’t an image. Export the plan as a PNG or JPG.");
    }
  }
  const at = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect(),
      k = (n: number) => Math.min(1, Math.max(0, n));
    return {
      x: k((e.clientX - box.left) / box.width),
      y: k((e.clientY - box.top) / box.height),
    };
  };
  const levels = plan.floors.map((_, i) => i).reverse();
  return (
    <div className="app own">
      <header>
        <a className="brand" href="/">
          <span>
            <ArrowUpRight />
          </span>
          Wayward
        </a>
        {editing ? (
          <>
            <button
              className="icon"
              aria-label="Undo"
              title="Undo"
              disabled={!past.length}
              onClick={() => {
                set(past.at(-1)!);
                remember(past.slice(0, -1));
                choose("");
              }}
            >
              <Undo2 />
            </button>
            <button
              className="done"
              onClick={() => {
                edit(false);
                choose("");
              }}
            >
              <Check /> Done
            </button>
          </>
        ) : (
          <button onClick={() => edit(true)}>Edit the building</button>
        )}
      </header>
      <main>
        <section className="stage" aria-label="Your building">
          <h1>
            {editing || !goal ? (
              "Draw your building"
            ) : (
              <>
                Can they find{" "}
                <span className="nowrap">
                  <Menu
                    look="plate"
                    label="Department"
                    value={goal.id}
                    options={departments.map((p) => ({
                      value: p.id,
                      label: p.name,
                    }))}
                    pick={(id) => {
                      aim(id);
                      fix(false);
                    }}
                  />
                  ?
                </span>
              </>
            )}
          </h1>
          {editing && (
            <div className="tools" role="group" aria-label="Add to the plan">
              {tools.map(([id, label, Icon]) => (
                <button
                  key={id}
                  aria-pressed={tool === id}
                  onClick={() => {
                    take(id);
                    if (id === "join") choose("");
                  }}
                >
                  <Icon />
                  {label}
                </button>
              ))}
            </div>
          )}
          {problem && <p role="alert">{problem}</p>}
          {levels.map((floor) => {
            const { image, ratio } = plan.floors[floor],
              H = W * ratio,
              here = plan.points.filter((p) => p.floor === floor);
            const xy = (id: string) => {
              const p = plan.points.find((q) => q.id === id)!;
              return [p.x * W, p.y * H];
            };
            return (
              <div className="level" key={floor}>
                <div className="bar">
                  <b>Level {floor + 1}</b>
                  {editing && (
                    <label className="button">
                      <ImagePlus /> {image ? "Change image" : "Add floor plan"}
                      <input
                        className="sr"
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          void picture(floor, e.target.files?.[0]);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  )}
                </div>
                <svg
                  viewBox={`0 0 ${W} ${H}`}
                  className={editing ? "editing " + tool : ""}
                  role="group"
                  aria-label={"Level " + (floor + 1)}
                  onPointerDown={(e) => {
                    if (!editing) return;
                    const id = (e.target as Element)
                      .closest("[data-id]")
                      ?.getAttribute("data-id");
                    if (!id) {
                      const { x, y } = at(e);
                      return add(floor, x, y);
                    }
                    if (tool === "join") {
                      if (point && point.id !== id && point.floor === floor) {
                        join(point.id, id);
                        return choose("");
                      }
                      return choose(id);
                    }
                    choose(id);
                    e.currentTarget.setPointerCapture(e.pointerId);
                    drag.current = { id, moved: false };
                  }}
                  onPointerMove={(e) => {
                    const d = drag.current;
                    if (!d) return;
                    if (!d.moved) remember([...past.slice(-30), plan]);
                    d.moved = true;
                    const to = at(e);
                    set({
                      ...plan,
                      points: plan.points.map((p) =>
                        p.id === d.id ? { ...p, ...to } : p,
                      ),
                    });
                  }}
                  onPointerUp={() => (drag.current = null)}
                  onPointerCancel={() => (drag.current = null)}
                >
                  {image ? (
                    <image href={image} width={W} height={H} />
                  ) : (
                    <rect width={W} height={H} rx="18" fill="#fffaf0" />
                  )}
                  {plan.links
                    .filter(([a]) => here.some((p) => p.id === a))
                    .map(([a, b]) => {
                      const [x1, y1] = xy(a),
                        [x2, y2] = xy(b);
                      return (
                        <line
                          key={a + b}
                          className={image ? "hall over" : "hall"}
                          {...{ x1, y1, x2, y2 }}
                        />
                      );
                    })}
                  {!editing &&
                    [0, 1, 2]
                      .sort((a, b) => +(a === who) - +(b === who))
                      .map((i) => (
                        <g key={i} stroke={people[i].color}>
                          {results[i]?.path.slice(1).map((id, k) => {
                            const from = results[i].path[k];
                            if (
                              !here.some((p) => p.id === id) ||
                              !here.some((p) => p.id === from)
                            )
                              return null;
                            const [x1, y1] = xy(from),
                              [x2, y2] = xy(id),
                              off = (i - 1) * 9;
                            return (
                              <line
                                key={id}
                                className="way"
                                strokeWidth={i === who ? 9 : 5}
                                transform={`translate(${off} ${off})`}
                                {...{ x1, y1, x2, y2 }}
                              />
                            );
                          })}
                        </g>
                      ))}
                  {here.map((p) => {
                    const shut =
                        p.kind === "lift" && plan.closed.includes(p.name),
                      last = results
                        .map((x, i) => ({ ...x, i }))
                        .filter((x) => !editing && x.path.at(-1) === p.id);
                    return (
                      <g
                        key={p.id}
                        data-id={p.id}
                        className={[
                          "point",
                          p.kind,
                          p.id === chosen && "chosen",
                          !editing && p.id === goal?.id && "goal",
                          shut && "shut",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        transform={`translate(${p.x * W} ${p.y * H})`}
                        {...(editing && {
                          tabIndex: 0,
                          role: "button",
                          "aria-label": `${kinds[p.kind]}: ${p.name}`,
                          onKeyDown: (e: React.KeyboardEvent) => {
                            if (e.key === "Enter") choose(p.id);
                            const step = {
                              ArrowLeft: [-0.01, 0],
                              ArrowRight: [0.01, 0],
                              ArrowUp: [0, -0.01],
                              ArrowDown: [0, 0.01],
                            }[e.key];
                            if (!step || p.id !== chosen) return;
                            e.preventDefault();
                            update({
                              x: Math.min(1, Math.max(0, p.x + step[0])),
                              y: Math.min(1, Math.max(0, p.y + step[1])),
                            });
                          },
                        })}
                      >
                        <circle r="26" className="reach" />
                        <circle r={p.kind === "turn" ? 9 : 15} />
                        <text y={-26} textAnchor="middle">
                          {(p.kind === "place" && p.sign) || p.name}
                          {shut && " ✕"}
                        </text>
                        {last.map((x, k) => (
                          <g
                            key={x.i}
                            className="mark"
                            transform={`translate(${(k - (last.length - 1) / 2) * 42} 40)`}
                          >
                            <circle r="17" fill={people[x.i].color} />
                            <path
                              d={
                                x.arrived
                                  ? "M-7 0l5 5 9-10"
                                  : "M-6-6l12 12M6-6l-12 12"
                              }
                            />
                          </g>
                        ))}
                      </g>
                    );
                  })}
                </svg>
              </div>
            );
          })}
          {editing && plan.floors.length < 5 && (
            <button
              className="quiet"
              onClick={() =>
                change({
                  ...plan,
                  floors: [
                    ...plan.floors,
                    { ratio: plan.floors.at(-1)!.ratio },
                  ],
                })
              }
            >
              <Plus /> Add a level
            </button>
          )}
        </section>
        {editing ? (
          <section className="results" aria-label="Edit">
            {point ? (
              <>
                <h2>{kinds[point.kind]}</h2>
                <label>
                  {point.kind === "place" ? "Name in the letter" : "Name"}
                  <input
                    value={point.name}
                    maxLength={40}
                    onChange={(e) => update({ name: e.target.value })}
                  />
                </label>
                {point.kind === "place" && (
                  <label>
                    Name on the sign
                    <input
                      value={point.sign ?? ""}
                      placeholder={point.name}
                      maxLength={40}
                      onChange={(e) => update({ sign: e.target.value })}
                    />
                  </label>
                )}
                {(point.kind === "lift" || point.kind === "stairs") && (
                  <p className="why">
                    Use the same name on another level to connect them.
                  </p>
                )}
                <button className="quiet" onClick={remove}>
                  <Trash2 /> Remove
                </button>
              </>
            ) : (
              <>
                <h2>
                  {tool === "join"
                    ? "Tap two points"
                    : tool === "move"
                      ? "Pick a tool"
                      : "Tap the plan"}
                </h2>
                <p className="why">
                  {tool === "join"
                    ? "Joins them, or separates them if they’re already joined."
                    : tool === "move"
                      ? "Drag a point to move it. Tap it to rename it."
                      : "Each new point joins the one before it."}
                </p>
              </>
            )}
            <button
              className="quiet"
              onClick={() => {
                change(example);
                choose("");
              }}
            >
              <RotateCcw /> Back to the example
            </button>
            <p className="hint">Your plan stays on this device.</p>
          </section>
        ) : (
          <section className="results" aria-label="Results">
            {!goal ? (
              <>
                <h2>Nothing to test yet</h2>
                <p className="why">Add an entrance and a department.</p>
                <button className="primary" onClick={() => edit(true)}>
                  Edit the building
                </button>
              </>
            ) : !directions ? (
              <>
                <h2>No way there</h2>
                <p className="why">
                  Nothing connects the entrance to {goal.name}.
                </p>
                <button className="primary" onClick={() => edit(true)}>
                  Edit the building
                </button>
              </>
            ) : (
              <>
                <h2 aria-live="polite" className={score === 3 ? "good" : ""}>
                  {score} of 3 arrived
                </h2>
                <div
                  className="cases"
                  role="group"
                  aria-label="Choose a visitor"
                >
                  {results.map((x, i) => (
                    <button
                      key={i}
                      aria-pressed={who === i}
                      style={
                        { "--who": people[i].color } as React.CSSProperties
                      }
                      onClick={() => select(i)}
                    >
                      <Portrait who={i} />
                      <span>
                        <b>{people[i].name}</b>
                        <small>{people[i].about}</small>
                      </span>
                      <em className={x.arrived ? "good" : "bad"}>
                        {x.arrived ? <Check /> : <X />}
                        {words[x.rule]}
                      </em>
                    </button>
                  ))}
                </div>
                {results[who].why && <p className="why">{results[who].why}</p>}
                <ol className="lines">
                  {say(plan, directions).map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ol>
                {score < 3 &&
                  (fixing ? (
                    <button className="primary" onClick={() => fix(true)}>
                      Fix the directions
                    </button>
                  ) : (
                    <p className="stop">
                      No wording can fix this. There’s no step-free way there.
                    </p>
                  ))}
                {lifts.map((name) => (
                  <button
                    key={name}
                    className="lift"
                    role="switch"
                    aria-checked={!plan.closed.includes(name)}
                    onClick={() => {
                      const closed = plan.closed.includes(name)
                        ? plan.closed.filter((c) => c !== name)
                        : [...plan.closed, name];
                      set({ ...plan, closed });
                    }}
                  >
                    {name}
                    <i />
                  </button>
                ))}
              </>
            )}
          </section>
        )}
      </main>
      <footer />
    </div>
  );
}
