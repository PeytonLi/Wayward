import { expect, test } from "vitest";
import { better, example, find, follow, say, usual, valid } from "../src/plan";
import { handout, languages, type Language } from "../src/handout";
import { readLetters, writeLetter } from "../src/parser";
import { examples, places, script, type Place } from "../src/domain";
const plan = example;
const rules = (d: ReturnType<typeof usual>, p = plan) =>
  follow(p, d!).map((x) => x.rule);
test("a drawn plan fails the way Linden does, and its fix works", () => {
  expect(valid(plan)).toBe(true);
  expect(rules(usual(plan, "i"))).toEqual(["ARRIVED", "NAME", "STEPS"]);
  expect(rules(better(plan, "i"))).toEqual(Array(3).fill("ARRIVED"));
  expect(say(plan, better(plan, "i")!)).toEqual([
    "Go to the café.",
    "Go past Blue Stairs.",
    "Take Garden Lift to level 2.",
    "Go past Blue Stairs.",
    "Go to the fish tank.",
    "Follow signs for Renal Unit.",
  ]);
  expect(rules(usual(plan, "c"))).toEqual(["ARRIVED", "NAME", "NAME"]);
  expect(rules(usual(plan, "j"))).toEqual(["ARRIVED", "ARRIVED", "STEPS"]);
});
test("a closed lift stops everyone and leaves no step-free way", () => {
  const shut = { ...plan, closed: ["Garden Lift"] };
  expect(rules(better(plan, "i"), shut)).toEqual(Array(3).fill("CLOSED"));
  expect(better(shut, "i")).toBeNull();
  expect(better(shut, "c")).not.toBeNull();
});
test("disconnected and damaged plans are refused", () => {
  const cut = { ...plan, links: plan.links.slice(1) };
  expect(find(cut, "a", "c", { stairs: true, closed: true })).toBeNull();
  for (const bad of [
    null,
    {},
    { ...plan, links: [["a", "zz"]] },
    { ...plan, points: [{ ...plan.points[0], x: 4 }] },
    { ...plan, floors: [] },
  ])
    expect(valid(bad)).toBe(false);
});
test("letters are read, repaired and written back", () => {
  const all = Object.keys(places) as Place[];
  const text =
    "Department,Directions\n" +
    all.map((p) => writeLetter(examples(p).A)).join("\n") +
    "\nRheumatology, At reception go east.\nOncology: Turn at the desk.\nnonsense";
  const rows = readLetters(text, []);
  expect(rows.map((x) => x.name)).toEqual([
    ...all.map((p) => places[p].name),
    "Rheumatology",
    "Oncology",
    "nonsense",
  ]);
  expect(rows.slice(5).every((x) => x.problem && !x.revision)).toBe(true);
  const fixed = readLetters(
    rows
      .slice(0, 5)
      .map((x) => writeLetter(x.fix!))
      .join("\r\n"),
    [],
  );
  expect(fixed.every((x) => x.results?.every((y) => y.arrived))).toBe(true);
  expect(
    readLetters(writeLetter(examples().A), ["East", "West"])[0].fix,
  ).toBeNull();
});
test("every handout has one line per direction in every language", () => {
  for (const p of Object.keys(places) as Place[])
    for (const r of [examples(p).B, examples(p).D])
      for (const lang of Object.keys(languages) as Language[]) {
        const { lines } = handout(r, lang);
        expect(lines.length).toBe(script(r).length);
        expect(lines.at(-1)).toContain(r.sign);
        if (lang === "en") expect(lines).toEqual(script(r));
      }
});
