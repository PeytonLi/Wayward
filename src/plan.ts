import type { Rule } from "./domain";
export const kinds = {
  start: "Entrance",
  turn: "Turn",
  place: "Department",
  lift: "Lift",
  stairs: "Stairs",
} as const;
export type Kind = keyof typeof kinds;
export type Point = {
  id: string;
  x: number;
  y: number;
  floor: number;
  kind: Kind;
  /** What the letter calls it. */
  name: string;
  /** What the sign says, for a department. */
  sign?: string;
};
export type Plan = {
  floors: { image?: string; ratio: number }[];
  points: Point[];
  links: [string, string][];
  closed: string[];
};
export type Directions = { route: string[]; sign: string };
const vertical = (p: Point) => p.kind === "lift" || p.kind === "stairs";
/** Lifts and stairs with one name are one shaft through every level. */
const shaft = (a: Point, b: Point) =>
  a.floor !== b.floor && vertical(a) && a.kind === b.kind && a.name === b.name;
const linked = (plan: Plan, a: Point, b: Point) =>
  plan.links.some(
    ([x, y]) => (x === a.id && y === b.id) || (x === b.id && y === a.id),
  );
/** The shortest way between two points, or null. */
export function find(
  plan: Plan,
  from: string,
  to: string,
  can: { stairs: boolean; closed: boolean },
) {
  const cost = new Map([[from, 0]]),
    back = new Map<string, string>(),
    open = new Set(plan.points);
  while (open.size) {
    let here: Point | undefined;
    for (const p of open)
      if (cost.has(p.id) && (!here || cost.get(p.id)! < cost.get(here.id)!))
        here = p;
    if (!here) return null;
    if (here.id === to) {
      const path = [to];
      while (back.has(path[0])) path.unshift(back.get(path[0])!);
      return path;
    }
    open.delete(here);
    // Nobody walks through one department to reach another.
    if (here.kind === "place" && here.id !== from) continue;
    for (const next of open) {
      const rides = shaft(here, next);
      if (!rides && !linked(plan, here, next)) continue;
      if (rides && here.kind === "stairs" && !can.stairs) continue;
      if (rides && plan.closed.includes(here.name) && !can.closed) continue;
      const total =
        cost.get(here.id)! +
        (rides ? 0.5 : Math.hypot(here.x - next.x, here.y - next.y));
      if (total < (cost.get(next.id) ?? Infinity)) {
        cost.set(next.id, total);
        back.set(next.id, here.id);
      }
    }
  }
  return null;
}
const byId = (plan: Plan, id: string) => plan.points.find((p) => p.id === id)!;
const begin = (plan: Plan) => plan.points.find((p) => p.kind === "start");
/** What someone who knows the building would tell you: shortest way, letter's name. */
export function usual(plan: Plan, to: string): Directions | null {
  const start = begin(plan),
    route = start && find(plan, start.id, to, { stairs: true, closed: true });
  return route ? { route, sign: byId(plan, to).name } : null;
}
/** Step-free, avoiding closed lifts, with the name on the sign. */
export function better(plan: Plan, to: string): Directions | null {
  const start = begin(plan),
    route = start && find(plan, start.id, to, { stairs: false, closed: false }),
    p = byId(plan, to);
  return route ? { route, sign: p.sign || p.name } : null;
}
/** Sofia, Margaret and Daniel follow the same directions, one hop at a time. */
export function follow(plan: Plan, { route, sign }: Directions) {
  const stops = route.map((id) => byId(plan, id)),
    target = stops[stops.length - 1],
    posted = target.sign || target.name,
    is = (a: string, b: string) =>
      a.trim().toLowerCase() === b.trim().toLowerCase();
  return [0, 1, 2].map((who) => {
    const end = (rule: Rule, at: number, why: string) => ({
      path: route.slice(0, at + 1),
      rule,
      why,
      arrived: rule === "ARRIVED",
    });
    for (let i = 1; i < stops.length; i++) {
      const [a, b] = [stops[i - 1], stops[i]];
      if (shaft(a, b)) {
        if (a.kind === "stairs" && who === 2)
          return end("STEPS", i - 1, `${a.name} can’t be used step-free.`);
        if (plan.closed.includes(a.name))
          return end("CLOSED", i - 1, `${a.name} is out of order.`);
      }
      if (
        i === stops.length - 1 &&
        !is(sign, posted) &&
        !(who === 0 && is(sign, target.name))
      )
        return end(
          "NAME",
          i - 1,
          `The directions say “${sign}”. The sign says “${posted}”.`,
        );
    }
    return end("ARRIVED", stops.length - 1, "");
  });
}
export function say(plan: Plan, { route, sign }: Directions) {
  const stops = route.map((id) => byId(plan, id));
  return [
    ...stops.slice(1, -1).flatMap((p, i) => {
      const before = stops[i];
      if (shaft(before, p)) return [`Take ${p.name} to level ${p.floor + 1}.`];
      // The ride itself is the instruction, so don't also send them to the door.
      if (stops[i + 2] && shaft(p, stops[i + 2])) return [];
      return [`Go ${vertical(p) ? "past" : "to"} ${p.name}.`];
    }),
    `Follow signs for ${sign}.`,
  ];
}
const p = (
  id: string,
  kind: Kind,
  floor: number,
  x: number,
  y: number,
  name: string,
  sign?: string,
): Point => ({ id, kind, floor, x, y, name, ...(sign && { sign }) });
/** Something to test, and to learn from, before drawing your own. */
export const example: Plan = {
  floors: [{ ratio: 0.42 }, { ratio: 0.42 }],
  points: [
    p("i", "place", 1, 0.38, 0.24, "Kidney clinic", "Renal Unit"),
    p("a", "start", 0, 0.1, 0.72, "Main door"),
    p("b", "turn", 0, 0.38, 0.72, "the café"),
    p("c", "place", 0, 0.38, 0.24, "Blood tests", "Phlebotomy"),
    p("d", "stairs", 0, 0.62, 0.72, "Blue Stairs"),
    p("e", "lift", 0, 0.88, 0.72, "Garden Lift"),
    p("f", "stairs", 1, 0.62, 0.72, "Blue Stairs"),
    p("g", "lift", 1, 0.88, 0.72, "Garden Lift"),
    p("h", "turn", 1, 0.38, 0.72, "the fish tank"),
    p("j", "place", 1, 0.12, 0.72, "Physiotherapy"),
  ],
  links: [
    ["a", "b"],
    ["b", "c"],
    ["b", "d"],
    ["d", "e"],
    ["f", "g"],
    ["f", "h"],
    ["h", "i"],
    ["h", "j"],
  ],
  closed: [],
};
/** Checks a plan read back from storage before anything trusts it. */
export function valid(x: unknown): x is Plan {
  const q = x as Plan;
  try {
    const ids = new Set(q.points.map((p) => p.id));
    return (
      q.floors.length > 0 &&
      q.floors.every((f) => f.ratio > 0) &&
      ids.size === q.points.length &&
      q.points.every(
        (p) =>
          Object.hasOwn(kinds, p.kind) &&
          typeof p.name === "string" &&
          p.x >= 0 &&
          p.x <= 1 &&
          p.y >= 0 &&
          p.y <= 1 &&
          p.floor >= 0 &&
          p.floor < q.floors.length,
      ) &&
      q.links.every(([a, b]) => ids.has(a) && ids.has(b)) &&
      q.closed.every((c) => typeof c === "string")
    );
  } catch {
    return false;
  }
}
