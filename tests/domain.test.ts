import { test, expect } from "vitest";
import {
  A,
  B,
  C,
  D,
  E,
  run,
  route,
  repair,
  validate,
  edges,
  examples,
  places,
  same,
  toLink,
  fromLink,
  type Node,
  type Place,
  type Revision,
  type Side,
} from "../src/domain";
const all = Object.keys(places) as Place[];
const arrived = (r: Revision) => run(r).filter((x) => x.arrived).length;
/** Every structured test a user can set up, plus one unknown sign. */
const every: Revision[] = all.flatMap((to) =>
  (["East", "West"] as Side[]).flatMap((side) =>
    (["Lift", "Stairs"] as const).flatMap((transport) =>
      [[], ["East"], ["West"], ["East", "West"]].flatMap((closed) =>
        [true, false].flatMap((alias) =>
          [
            "blue signs",
            "",
            ...all.flatMap((p) => [places[p].name, places[p].sign]),
          ].map((sign) => ({
            to,
            side,
            transport,
            closed: closed as Side[],
            alias,
            sign,
          })),
        ),
      ),
    ),
  ),
);
test("golden Oncology journey", () => {
  expect(A).toEqual({
    side: "East",
    transport: "Stairs",
    sign: "Oncology",
    alias: false,
    closed: [],
  });
  for (const [r, expected] of [
    [A, ["ARRIVED", "NAME", "STEPS"]],
    [B, Array(3).fill("ARRIVED")],
    [C, Array(3).fill("CLOSED")],
    [D, Array(3).fill("ARRIVED")],
    [E, Array(3).fill("CLOSED")],
  ] as const)
    expect(run(r).map((x) => x.rule)).toEqual(expected);
  expect([B.side, D.side]).toEqual(["East", "West"]);
  expect(run(E)[2].alternative).toBeNull();
  expect(run(C)[2].alternative).toContain("W");
});
test("each destination breaks, repairs and reroutes as signed", () => {
  const counts = (to: Place) => Object.values(examples(to)).map(arrived);
  expect(counts("imaging")).toEqual([1, 3, 0, 3, 0]);
  expect(counts("cardiology")).toEqual([2, 3, 0, 3, 0]);
  expect(counts("outpatients")).toEqual([2, 3, 0, 3, 0]);
  expect(counts("pharmacy")).toEqual([0, 3, 3, 3, 3]);
  expect(examples("cardiology").B.side).toBe("West");
  expect(run(examples("pharmacy").A)[0].rule).toBe("CORRIDOR");
});
test("no run makes an illegal move, and a repair exists exactly when a step-free route does", () => {
  for (const r of every) {
    for (const x of run(r)) {
      for (let i = 1; i < x.path.length; i++) {
        const edge = edges.find(
          ([a, b]) =>
            [a, b].includes(x.path[i]) && [a, b].includes(x.path[i - 1]),
        );
        expect(edge).toBeTruthy();
        if (edge![2] === "Stairs") expect(x.profile).not.toBe("Step-free");
        else if (edge![2]) expect(r.closed).not.toContain(edge![2]);
      }
      if (x.arrived) expect(x.path.at(-1)).toBe(r.to);
    }
    const fixed = repair(r);
    expect(!!fixed).toBe(!!route(r.to!, r, "Step-free"));
    if (fixed) expect(arrived(fixed)).toBe(3);
  }
});
test("graph rejects bad edges", () => {
  expect(() => validate([["W", "missing" as Node]])).toThrow();
  expect(() => validate([...edges, edges[0]])).toThrow();
  expect(() => validate([["west", "E"]])).toThrow();
});
test("profile knowledge, color and wrong destination", () => {
  expect(run({ ...A, alias: true })[1].arrived).toBe(true);
  expect(run({ ...B, sign: "blue signs" })[0].rule).toBe("NAME");
  expect(run({ ...B, sign: "Imaging" })[0].rule).toBe("WRONG");
  expect(run({ ...B, sign: "" })[0].rule).toBe("REVIEW");
  expect(run(A)).toEqual(run(structuredClone(A)));
});
test("links round trip and reject anything malformed", () => {
  for (const r of every) expect(same(fromLink("#" + toLink(r))!, r)).toBe(true);
  for (const bad of [
    "",
    "#journey",
    "#to=constructor&side=East&up=Lift",
    "#to=imaging&side=North&up=Lift",
    "#to=imaging&side=East&up=Lift&sign=" + "x".repeat(71),
  ])
    expect(fromLink(bad)).toBeUndefined();
});
