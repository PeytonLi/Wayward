import { goal, script, type Revision, type Side } from "./domain";
type Reading =
  | { patch: Partial<Revision>; problem?: undefined }
  | { patch?: undefined; problem: string };
const gap = /^[\s,.;:]*(?:(?:and|then)\b[\s,]*)*/i;
/** Reads directions clause by clause. Anything it can't model is named, never skipped. */
export function parse(text: string, current: Revision): Reading {
  let rest = text.trim();
  function take(pattern: RegExp) {
    rest = rest.replace(gap, "");
    const match = rest.match(pattern);
    if (match) rest = rest.slice(match[0].length);
    return match;
  }
  const stuck = (ask: string) => {
    const clause = rest.replace(gap, "").split(/[.,;]/)[0].trim();
    return {
      problem:
        (clause ? `Can’t test “${clause.slice(0, 60)}” yet. ` : "") + ask,
    };
  };
  const pharmacy = goal(current) === "pharmacy";
  take(/^(?:at|from) reception\b/i);
  const corridor = take(/^(?:go|turn|head) (east|west)\b/i);
  if (!corridor) return stuck("Start with “go east” or “go west”.");
  const side: Side = corridor[1].toLowerCase() === "east" ? "East" : "West";
  const up = take(
    /^take (?:the )?(?:(east|west) )?(lift|elevator|stairs)(?: up)? to (?:level|floor) (?:2|two)\b/i,
  );
  if (pharmacy && up)
    return { problem: "Pharmacy is on level 1. Leave out the way up." };
  if (!pharmacy && !up)
    return stuck(
      "Say “take East Lift to level 2” or “take the stairs to level 2”.",
    );
  if (up?.[1] && up[1].toLowerCase() !== side.toLowerCase())
    return {
      problem: `The ${side.toLowerCase()} corridor leads to the ${side} Lift. Use the same side for both.`,
    };
  const walk = take(
    /^continue (?:to the junction|past the junction to the (?:east|west) lift)\b/i,
  );
  const follow = take(
    /^follow (?:the )?signs (?:for|to) ([a-z][a-z -]{0,69})/i,
  );
  if (!follow) return stuck("End with “follow signs for” and a name.");
  if (rest.replace(gap, "")) return stuck("End after the name on the sign.");
  const patch: Partial<Revision> = {
    side,
    sign: follow[1].trim(),
    ...(up && {
      transport: up[2].toLowerCase() === "stairs" ? "Stairs" : "Lift",
    }),
  };
  const expected = script({ ...current, ...patch }).find((line) =>
    line.startsWith("Continue"),
  );
  if (
    (walk ? walk[0].toLowerCase() + "." : undefined) !== expected?.toLowerCase()
  )
    return {
      problem: expected
        ? `Before the signs, say “${expected.slice(0, -1).toLowerCase()}”.`
        : `Leave out “${walk![0].toLowerCase()}”. The sign is beside the ${side} Lift.`,
    };
  return { patch };
}
