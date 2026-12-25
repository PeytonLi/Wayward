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
  outpatients: [520, 78, "Outpatients"],
} as const;
export type Node = keyof typeof rooms;
export type Side = "East" | "West";
export type Revision = {
  side: Side;
  transport: "Lift" | "Stairs";
  sign: string;
  alias: boolean;
  closed: Side[];
};
export const A: Revision = {
  side: "East",
  transport: "Stairs",
  sign: "Oncology",
  alias: false,
  closed: [],
};
export const B: Revision = {
  ...A,
  transport: "Lift",
  sign: "Cancer Centre",
  alias: true,
};
export const C: Revision = { ...B, closed: ["East"] };
export const D: Revision = { ...C, side: "West" };
export const E: Revision = { ...D, closed: ["East", "West"] };
export const presets = { A, B, C, D, E };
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
  return [
    "At reception go " + r.side.toLowerCase() + ".",
    "Take " +
      (r.transport === "Stairs" ? "the stairs" : r.side + " Lift") +
      " to level 2.",
    "Continue to the junction.",
    "Follow signs for " + r.sign + ".",
  ];
}
export function simulate(r: Revision, p: Profile, control = false) {
  const path: Node[] = ["reception"];
  function finish(rule: string, reason: string, phrase: number) {
    return {
      profile: p,
      path,
      rule,
      reason,
      phrase,
      arrived: rule === "ARRIVED",
      alternative: route(control ? "pharmacy" : "oncology", r, p),
    };
  }
  const west = r.side === "West",
    stairs = r.transport === "Stairs";
  const steps: Node[] = control
    ? ["west", "pharmacy"]
    : west
      ? ["west", "W", "J2"]
      : stairs
        ? ["east", "stairs", "S", "E", "J2"]
        : ["east", "E", "J2"];
  if (!control && west && stairs)
    return finish("REVIEW", "No stairs in the west corridor.", 1);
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
  if (!control) {
    const label = r.sign.trim().toLowerCase();
    if (!label) return finish("REVIEW", "Specify which sign to follow.", 3);
    if (label === "imaging") {
      path.push("imaging");
      return finish("WRONG", "These signs lead to Imaging.", 3);
    }
    if (
      label !== "cancer centre" &&
      !(label === "oncology" && (p === "Returning" || r.alias))
    )
      return finish(
        "NAME",
        "The sign reads “Cancer Centre” . No visible match for “" +
          r.sign +
          "”.",
        3,
      );
    path.push("oncology");
  }
  return finish(
    "ARRIVED",
    "Reached " + rooms[path[path.length - 1]][2] + ".",
    -1,
  );
}
export function run(r: Revision) {
  return profiles.map((p) => simulate(r, p));
}
