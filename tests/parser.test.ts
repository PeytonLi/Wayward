import { expect, test } from "vitest";
import { parse } from "../src/parser";
import { A, examples, places, same, script, type Place } from "../src/domain";
test("every example reads back exactly", () => {
  for (const to of Object.keys(places) as Place[])
    for (const r of Object.values(examples(to))) {
      const { patch } = parse(script(r).join(" "), r);
      expect(patch && same({ ...r, ...patch }, r)).toBe(true);
    }
});
test("natural punctuation and joining words are accepted", () => {
  expect(
    parse(
      "At reception, go east, take the elevator to level two, then continue to the junction and follow the signs to Cancer Centre",
      A,
    ).patch,
  ).toEqual({ side: "East", transport: "Lift", sign: "Cancer Centre" });
});
test("conflicting or unsupported directions are explained, never skipped", () => {
  const problem = (text: string, r = A) => parse(text, r).problem;
  expect(problem("Turn at the desk.")).toContain("Turn at the desk");
  expect(
    problem("Go west. Take East Lift to level 2. Continue to the junction."),
  ).toContain("West Lift");
  expect(problem("Go east. Wave. Follow signs for Oncology.")).toContain(
    "Wave",
  );
  expect(
    problem("Go east. Take East Lift to level 2. Follow signs for Oncology."),
  ).toContain("continue to the junction");
  expect(problem(script(A).join(" ") + " Then sit down.")).toContain(
    "sit down",
  );
  expect(
    problem(
      "Go west. Take West Lift to level 2. Continue to the junction. Follow signs for Cardiology.",
      examples("cardiology").B,
    ),
  ).toContain("Leave out");
  expect(
    problem("Go west. Take West Lift to level 2.", examples("pharmacy").A),
  ).toContain("level 1");
});
