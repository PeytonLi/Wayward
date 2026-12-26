import { ConvexClient } from "convex/browser";
import { report } from "./diagnostics";
import { api } from "../convex/_generated/api";
import type { FunctionArgs, FunctionReturnType } from "convex/server";
import { useEffect, useState } from "react";
import { run, A, type Revision } from "./domain";
const url = import.meta.env.VITE_CONVEX_URL;
const client = url ? new ConvexClient(url) : null;
const session = "wayward.guest.1";
function guest() {
  let key = localStorage.getItem(session);
  if (!key) {
    key = crypto.randomUUID();
    localStorage.setItem(session, key);
  }
  return key;
}
type Entry = {
  id: string;
  revision: Revision;
  results: string;
  expires: number;
  synced?: boolean;
};
function read(key: string): Entry[] {
  return JSON.parse(localStorage.getItem(key) || "[]").filter(
    (r: { expires: number }) => r.expires > Date.now(),
  );
}
export const send = (
  args: FunctionArgs<typeof api.reports.send>,
): Promise<unknown> =>
  client ? client.mutation(api.reports.send, args) : Promise.reject();
type Reports = FunctionReturnType<typeof api.reports.list>;
/** What people who scanned a printed code have said, as it arrives. */
function useReports(key: string, off: boolean) {
  const [reports, set] = useState<Reports>();
  useEffect(() => {
    if (off || !client) return;
    set(undefined);
    return client.onUpdate(api.reports.list, { key }, set, () =>
      report("sync-failure"),
    );
  }, [key]);
  return reports;
}
export function useRuns(sample?: Revision) {
  const [key, setKey] = useState(guest),
    [rows, set] = useState(() => read(key)),
    [status, label] = useState(client ? "Connecting" : "Local");
  const reports = useReports(key, !!sample);
  useEffect(() => {
    if (sample) return;
    const sync = (event: StorageEvent) => {
      if (event.key !== session && event.key !== key) return;
      const next = guest();
      setKey(next);
      set(read(next));
    };
    window.addEventListener("storage", sync);
    let remote: Entry[] = [];
    function refresh() {
      const pending = read(key).filter(
        (e) => !remote.some((x) => x.id === e.id),
      );
      set([...remote, ...pending].slice(-40));
      label(pending.length ? "Sync pending" : "Convex live");
    }
    const stop = client?.onUpdate(
      api.runs.list,
      { key },
      (data) => {
        if (localStorage.getItem(session) !== key) return;
        remote = data.map((e) => ({ ...e, synced: true }));
        // Another tab may already have cached runs newer than this snapshot.
        const newest = remote.at(-1)?.expires ?? 0;
        const cache = read(key).filter(
          (e) =>
            (!e.synced || e.expires > newest) &&
            !remote.some((x) => x.id === e.id),
        );
        localStorage.setItem(
          key,
          JSON.stringify([...remote, ...cache].slice(-40)),
        );
        refresh();
      },
      () => {
        report("sync-failure");
        label("Local");
      },
    );
    if (client)
      for (const e of read(key).filter((e) => !e.synced))
        void client
          .mutation(api.runs.append, { key, id: e.id, revision: e.revision })
          .catch(() => label("Local"));
    // Say so only once it's clear there is no connection.
    const wait = setTimeout(
      () => label((s) => (s === "Connecting" ? "Local" : s)),
      6000,
    );
    const expiry = setInterval(() => {
      if (localStorage.getItem(session) !== key) return;
      const valid = read(key);
      localStorage.setItem(key, JSON.stringify(valid));
      set(valid);
    }, 60000);
    return () => {
      clearInterval(expiry);
      clearTimeout(wait);
      stop?.();
      window.removeEventListener("storage", sync);
    };
  }, [key]);
  function add(revision: Revision) {
    const id = crypto.randomUUID(),
      entry = {
        revision,
        id,
        results: JSON.stringify(run(revision)),
        expires: Date.now() + 86400000,
      };
    const next = [...read(key), entry].slice(-40);
    localStorage.setItem(key, JSON.stringify(next));
    set(next);
    if (client) {
      label("Sync pending");
      void client
        .mutation(api.runs.append, { key, id, revision })
        .catch(() => label("Local"));
    }
  }
  function reset() {
    localStorage.removeItem(key);
    localStorage.removeItem(session);
    setKey(guest());
    set([]);
  }
  return {
    history: sample ? [sample] : [A, ...rows.map((e) => e.revision)],
    latest:
      sample || !rows.length
        ? undefined
        : (JSON.parse(rows.at(-1)!.results) as ReturnType<typeof run>),
    reports,
    add,
    reset,
    status: sample ? "Read-only" : status,
  };
}
