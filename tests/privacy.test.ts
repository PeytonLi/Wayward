import { expect, test } from "vitest";
import { sanitize } from "../src/diagnostics";
test("diagnostics carry no custom input, URLs, identifiers or thrown content", () => {
  const event = sanitize({
    type: undefined,
    message: "private transcript",
    user: { email: "private email" },
    exception: { values: [{ value: "private exception" }] },
    breadcrumbs: [{ message: "private" }],
    tags: { key: "private" },
    request: { url: "private" },
  });
  expect(JSON.stringify(event)).not.toContain("private");
  expect(event.message).toBe("studio-error");
  expect(sanitize({ type: undefined, message: "sync-failure" }).message).toBe(
    "sync-failure",
  );
});
