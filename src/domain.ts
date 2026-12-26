export const profiles = ["Returning", "First-time", "Step-free"] as const;
export type Profile = (typeof profiles)[number];
export const rooms = {
  reception: [320, 370, "Reception"],
  west: [120, 370, "West Lift"],
  east: [520, 370, "East Lift"],
  stairs: [610, 370, "Stairs"],
  pharmacy: [120, 295, "Pharmacy"],
  W: [120, 165, "West Lift"],
  E: [520, 165, "East Lift"],
  S: [610, 165, "Stairs"],
  J2: [320, 165, "Junction"],
  oncology: [320, 232, "Cancer Centre"],
  imaging: [320, 78, "Imaging"],
  cardiology: [120, 78, "Cardiology"],
  outpatients: [520, 232, "Outpatients"],
} as const;
export type Node = keyof typeof rooms;
export type Side = "East" | "West";
// What the appointment letter calls each department, and what its sign says.
export const places = {
  oncology: { name: "Oncology", sign: "Cancer Centre" },
  imaging: { name: "Radiology", sign: "Imaging" },
  cardiology: { name: "Cardiology", sign: "Cardiology" },
  outpatients: { name: "Outpatients", sign: "Outpatients" },
  pharmacy: { name: "Pharmacy", sign: "Pharmacy" },
} as const;
export type Place = keyof typeof places;
export type Revision = {
  /** Oncology when absent. */
  to?: Place;
  side: Side;
  transport: "Lift" | "Stairs";
  sign: string;
  alias: boolean;
  closed: Side[];
};
export const goal = (r: Revision): Place => r.to ?? "oncology";
// Which department signs can be read from each stop.
const posted: Partial<Record<Node, Place[]>> = {
  J2: ["oncology", "imaging"],
  W: ["cardiology"],
  E: ["outpatients"],
  west: ["pharmacy"],
};
// Departments signed beside a lift rather than at the junction.
export const beside: Partial<Record<Place, Side>> = {
  cardiology: "West",
  outpatients: "East",
};
export function signsAt(n: Node) {
  return (posted[n] ?? []).map((p) => places[p].sign);
}
/** Where a printed code can go, and what to call each spot. */
export const stops = ["J2", "W", "E", "west", "east"] as const;
export type Stop = (typeof stops)[number];
export const spot = (n: Node) =>
  rooms[n][2] + ", level " + (rooms[n][1] > 260 ? 1 : 2);
export function same(a: Revision, b: Revision) {
  return (
    goal(a) === goal(b) &&
    a.alias === b.alias &&
    a.transport === b.transport &&
    a.side === b.side &&
    a.sign === b.sign &&
    [...a.closed].sort().join() === [...b.closed].sort().join()
  );
}
/** The five example situations for a destination, starting from the letter as sent. */
export function examples(to: Place = "oncology") {
  const A: Revision = {
    ...(to === "oncology" ? {} : { to }),
    side: "East",
    transport: "Stairs",
    sign: places[to].name,
    alias: false,
    closed: [],
  };
  const B = repair(A)!;
  const C: Revision = { ...B, closed: [B.side] };
  const D: Revision = to === "pharmacy" ? C : repair(C)!;
  const E: Revision = { ...D, closed: ["East", "West"] };
  return { A, B, C, D, E };
}
type Edge = [Node, Node, (Side | "Stairs")?];
export const edges: Edge[] = [
  ["reception", "west"],
  ["west", "pharmacy"],
  ["reception", "east"],
  ["east", "stairs"],
  ["stairs", "S", "Stairs"],
  ["west", "W", "West"],
  ["east", "E", "East"],
  ["E", "S"],
  ["W", "J2"],
  ["E", "J2"],
  ["J2", "oncology"],
  ["J2", "imaging"],
  ["W", "cardiology"],
  ["E", "outpatients"],
];
export function validate(graph = edges) {
  const ids = new Set<string>();
  for (const [a, b, via] of graph) {
    if (!Object.hasOwn(rooms, a) || !Object.hasOwn(rooms, b) || a === b)
      throw Error("Invalid edge");
    const key = [a, b].sort().join("/");
    if (ids.has(key)) throw Error("Duplicate edge");
    ids.add(key);
    if ((rooms[a][1] > 260 !== rooms[b][1] > 260) !== !!via)
      throw Error("Invalid floor crossing");
  }
}
validate();
function allowed(via: Edge[2], r: Revision, p: Profile) {
  return (
    !via || (via === "Stairs" ? p !== "Step-free" : !r.closed.includes(via))
  );
}
export function route(target: Node, r: Revision, p: Profile) {
  const queue: Node[][] = [["reception"]],
    seen = new Set<Node>();
  for (const path of queue) {
    const here = path[path.length - 1];
    if (here === target) return path;
    if (seen.has(here)) continue;
    seen.add(here);
    for (const [a, b, via] of edges)
      if ((a === here || b === here) && allowed(via, r, p))
        queue.push([...path, a === here ? b : a]);
  }
  return null;
}
export function script(r: Revision) {
  const to = goal(r),
    near = beside[to],
    follow = "Follow signs for " + r.sign + ".",
    start = "At reception go " + r.side.toLowerCase() + ".";
  if (to === "pharmacy") return [start, follow];
  return [
    start,
    "Take " +
      (r.transport === "Stairs" ? "the stairs" : r.side + " Lift") +
      " to level 2.",
    ...(near === r.side
      ? []
      : [
          near
            ? "Continue past the junction to the " + near + " Lift."
            : "Continue to the junction.",
        ]),
    follow,
  ];
}
export type Rule =
  "ARRIVED" | "NAME" | "STEPS" | "CLOSED" | "WRONG" | "CORRIDOR" | "REVIEW";
export function simulate(r: Revision, p: Profile) {
  const to = goal(r),
    path: Node[] = ["reception"],
    last = script(r).length - 1;
  function finish(rule: Rule, reason: string, phrase: number) {
    return {
      profile: p,
      path,
      rule,
      reason,
      phrase,
      arrived: rule === "ARRIVED",
      alternative: route(to, r, p),
    };
  }
  const west = r.side === "West",
    stairs = r.transport === "Stairs",
    near = beside[to];
  const steps: Node[] = [west ? "west" : "east"];
  if (to !== "pharmacy") {
    if (west && stairs)
      return finish("REVIEW", "No stairs in the west corridor.", 1);
    if (stairs) steps.push("stairs", "S", "E");
    else steps.push(west ? "W" : "E");
    if (near !== r.side) steps.push("J2");
    if (near && near !== r.side) steps.push(near === "West" ? "W" : "E");
  }
  for (const next of steps) {
    const prev = path[path.length - 1];
    const edge = edges.find(
      ([a, b]) => (a === prev && b === next) || (b === prev && a === next),
    );
    if (!edge) throw Error("Disconnected instruction");
    if (!allowed(edge[2], r, p))
      return stairs
        ? finish("STEPS", "Stairs break the step-free requirement.", 1)
        : finish("CLOSED", r.side + " Lift is closed.", 1);
    path.push(next);
  }
  const label = r.sign.trim().toLowerCase(),
    here = posted[path[path.length - 1]] ?? [];
  if (!label) return finish("REVIEW", "Specify which sign to follow.", last);
  if (!here.length)
    return finish(
      "CORRIDOR",
      "Nothing is signed from the " + r.side.toLowerCase() + " corridor.",
      0,
    );
  const known =
    label === places[to].name.toLowerCase() && (p === "Returning" || r.alias);
  const found =
    here.find((x) => places[x].sign.toLowerCase() === label) ??
    (known ? here.find((x) => x === to) : undefined);
  if (!found)
    return finish(
      "NAME",
      "No visible sign matches “" + r.sign.trim() + "”.",
      last,
    );
  path.push(found);
  if (found !== to)
    return finish(
      "WRONG",
      "These signs lead to " + places[found].sign + ".",
      last,
    );
  return finish("ARRIVED", "Reached " + places[to].sign + ".", -1);
}
export function run(r: Revision) {
  return profiles.map((p) => simulate(r, p));
}
/** Clear directions that get everyone there with today's lifts, or null. */
export function repair(r: Revision): Revision | null {
  const to = goal(r),
    { name, sign } = places[to];
  const sides: Side[] =
    beside[to] === "West" ? ["West", "East"] : ["East", "West"];
  for (const side of sides) {
    const next: Revision = {
      ...r,
      side,
      transport: "Lift",
      sign,
      alias: name !== sign,
    };
    if (run(next).every((x) => x.arrived)) return next;
  }
  return null;
}
export const presets = examples();
export const { A, B, C, D, E } = presets;
/** Links carry the test in the fragment, which browsers never send to a server. */
export function toLink(r: Revision) {
  return new URLSearchParams({
    to: goal(r),
    side: r.side,
    up: r.transport,
    sign: r.sign,
    ...(r.alias && { alias: "1" }),
    ...(r.closed.length && { closed: [...r.closed].sort().join("-") }),
  }).toString();
}
export function fromLink(hash: string): Revision | undefined {
  const q = new URLSearchParams(hash.replace(/^#/, "")),
    to = q.get("to") ?? "",
    side = q.get("side"),
    transport = q.get("up"),
    sign = q.get("sign") ?? "",
    closed = (q.get("closed") ?? "").split("-");
  if (
    !Object.hasOwn(places, to) ||
    (side !== "East" && side !== "West") ||
    (transport !== "Lift" && transport !== "Stairs") ||
    sign.length > 70
  )
    return;
  return {
    ...(to === "oncology" ? {} : { to: to as Place }),
    side,
    transport,
    sign,
    alias: q.get("alias") === "1",
    closed: (["East", "West"] as Side[]).filter((s) => closed.includes(s)),
  };
}
