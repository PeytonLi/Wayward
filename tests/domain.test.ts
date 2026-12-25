import { test, expect } from "vitest";
import {
  A,
  B,
  C,
  D,
  E,
  profiles,
  run,
  simulate,
  route,
  validate,
  edges,
  type Node,
} from "../src/domain";
test("golden journey and unaffected pharmacy", () => {
  for (const [r, expected] of [
    [A, ["ARRIVED", "NAME", "STEPS"]],
    [B, Array(3).fill("ARRIVED")],
    [C, Array(3).fill("CLOSED")],
    [D, Array(3).fill("ARRIVED")],
    [E, Array(3).fill("CLOSED")],
  ] as const) {
    expect(run(r).map((x) => x.rule)).toEqual(expected);
    for (const p of profiles) expect(simulate(r, p, true).arrived).toBe(true);
  }
  expect(run(E)[2].alternative).toBeNull();
  expect(run(C)[2].alternative).toContain("W");
});
test("all destinations reachable and graph rejects bad edges", () => {
  for (const target of [
    "oncology",
    "pharmacy",
    "imaging",
    "cardiology",
    "outpatients",
  ] as Node[])
    expect(route(target, A, "Step-free")).toBeTruthy();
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
