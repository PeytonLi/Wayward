import { expect, test } from "vitest";
import { parse } from "../src/parser";
import { presets, script } from "../src/domain";
test("sample scripts round trip without changing the letter or operating state", () => {
  for (const r of Object.values(presets))
    expect(parse(script(r).join(" "))).toEqual({
      side: r.side,
      transport: r.transport,
      sign: r.sign,
    });
});
test("conflicting or unsupported routes require review", () => {
  expect(
    parse(
      "At reception go west. Take East Lift to level 2. Continue to the junction. Follow signs for Oncology.",
    ),
  ).toBeNull();
  expect(parse("Go up and turn.")).toBeNull();
});
