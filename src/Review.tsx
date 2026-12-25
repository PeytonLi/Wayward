import { AuthKitProvider, useAuth } from "@workos-inc/authkit-react";
import { useEffect, useState } from "react";
import { ConvexClient } from "convex/browser";
import { clientId } from "./provider";
import { api } from "../convex/_generated/api";
import type { FunctionReturnType } from "convex/server";
import type { Revision } from "./domain";
import { report } from "./diagnostics";
import Speech from "./Speech";
type Props = { revision: Revision; load: (r: Revision) => void };
function Panel({ revision, load }: Props) {
  const { user, signIn, signOut, getAccessToken, isLoading } = useAuth();
  const [db, set] = useState<ConvexClient>(),
    [data, show] = useState<FunctionReturnType<typeof api.reviews.list>>(),
    [error, fail] = useState(false);
  useEffect(() => {
    if (!user) return;
    const client = new ConvexClient(import.meta.env.VITE_CONVEX_URL);
    client.setAuth(async () => (await getAccessToken()) || null);
    set(client);
    const stop = client.onUpdate(api.reviews.list, {}, show, () => {
      fail(true);
      report("review-failure");
    });
    return () => {
      stop();
      void client.close();
      show(undefined);
      set(undefined);
    };
  }, [user?.id]);
  if (isLoading) return <p>Checking sign-in…</p>;
  if (!user)
    return <button onClick={() => void signIn()}>Sign in with WorkOS</button>;
  async function decide(decision: "approved" | "flagged") {
    try {
      fail(false);
      await db?.mutation(api.reviews.decide, { revision, decision });
    } catch {
      fail(true);
      report("review-failure");
    }
  }
  return (
    <article>
      <small>ORGANIZATION REVIEW</small>
      <button onClick={() => void signOut()}>Sign out</button>
      {error && (
        <p role="alert">Review unavailable. Your guest tests are unaffected.</p>
      )}
      {data === null && (
        <p>Sign in with organization membership to access reviews.</p>
      )}
      {data?.write && (
        <>
          {db && (
            <Speech
              client={db}
              apply={(patch) => load({ ...revision, ...patch })}
            />
          )}
          <p>
            Share the tested directions and lift status with your organization.
          </p>
          <button onClick={() => decide("flagged")}>Flag for review</button>
          <button onClick={() => decide("approved")}>Approve revision</button>
        </>
      )}
      {data?.rows.map((row) => (
        <div className="diff" key={row._id}>
          <b>
            {row.decision} · {row.revision.side} · {row.revision.sign}
          </b>
          <button onClick={() => load(row.revision)}>Load draft</button>
        </div>
      ))}
    </article>
  );
}
export default function Review(p: Props) {
  return (
    <AuthKitProvider
      clientId={clientId}
      redirectUri={location.origin + "/callback"}
      devMode={
        location.hostname === "127.0.0.1" || location.hostname === "localhost"
      }
    >
      <Panel {...p} />
    </AuthKitProvider>
  );
}
