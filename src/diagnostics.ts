import type { ErrorEvent } from "@sentry/react";
const codes = [
  "scene-unavailable",
  "speech-failure",
  "sync-failure",
  "review-failure",
  "studio-error",
] as const;
type Code = (typeof codes)[number];
export function sanitize(event: ErrorEvent): ErrorEvent {
  const code = codes.find((c) => c === event.message) ?? "studio-error";
  return {
    type: undefined,
    event_id: event.event_id,
    timestamp: event.timestamp,
    platform: "javascript",
    level: "error",
    message: code,
    fingerprint: ["wayward", code],
    tags: { surface: code.split("-")[0] },
  };
}
const dsn = import.meta.env.VITE_SENTRY_DSN;
const sdk =
  dsn && typeof window !== "undefined" && import.meta.env.MODE !== "test"
    ? import("@sentry/react").then((s) => {
        s.init({
          dsn,
          beforeSend: sanitize,
          sendClientReports: false,
          maxBreadcrumbs: 0,
          defaultIntegrations: false,
        });
        return s;
      })
    : null;
export function report(code: Code) {
  void sdk?.then((s) => s.captureMessage(code, "error")).catch(() => {});
}
if (sdk) {
  window.addEventListener("error", () => report("studio-error"));
  window.addEventListener("unhandledrejection", () => report("studio-error"));
}
