# Development notes

Setup, privacy and release details. Start with the [README](README.md).

## Run locally

Use Node 24 and npm. Install with `npm ci`. For the browser-only version run `npm run dev -- --host 127.0.0.1 --port 5173 --strictPort` without a VITE_CONVEX_URL. Open http://127.0.0.1:5173/.

For local reactive storage, start `npx convex dev` first in a separate terminal with CONVEX_AGENT_MODE set to anonymous. Keep it running. It provisions the local backend and writes VITE_CONVEX_URL into the ignored .env.local file. Restart Vite after changing the environment. Use the same hostname across tabs.

## Inputs and data

The editor reads directions clause by clause under Use a recording. It names any clause it cannot test instead of skipping it. Use the sample recording or type text with no provider. For optional local microphone transcription set ASSEMBLYAI_API_KEY in .env.local and restart Vite. Never prefix this secret with VITE_. Consent sends audio through the local development middleware to AssemblyAI. Transcript deletion is best effort. Confirm provider retention and costs before use. Browser recording stops after 45 seconds. Editing removes word timing links. Only confirmed structured fields are used for simulation.

“I’m lost” reports hold only the stop, the department and one of four reasons. The code carries a one-way hash of the guest key, so it can add reports but never read them. Reports are deleted after seven days, and one board accepts at most 200.

The local Vite development and preview servers provide the recording endpoint on loopback only. A static host alone cannot transcribe. Keep the server private. The browser holds a random guest capability and caches the last 40 runs. Convex schedules guest removal after 24 hours. Reset rotates the local capability, leaving prior server rows to expire. Use fictional inputs only.

## Partner configuration

- **Convex** runs locally on port 3210. Keep guest runs and organization decisions separate. Review decisions persist until removed by a database administrator.
- **WorkOS** uses the public AuthKit client ID in [provider.ts](src/provider.ts) in both React and the Convex token validator. Use the exact origin http://127.0.0.1:5173 with callback /callback and logout /. The staging organization is Wayward · Linden Hospital. Members can read decisions. The admin and reviewer roles can approve or flag a tested revision. Sign-in alone grants no membership. Manage memberships in WorkOS. Guest results are never automatically posted to the review list.
- **Sentry** activates with VITE_SENTRY_DSN in .env.local at startup or build time. The SDK discards request content, custom messages, stacks, breadcrumbs and identities. Run node scripts/telemetry.mjs to inspect an intercepted synthetic event without sending it to Sentry.
- **Hedra** has not generated anything yet because the API wallet has no credit. `HEDRA_API_KEY=… node video/hedra.mjs` uploads Margaret’s portrait and recorded line to the Hedra v3 API and replaces public/voice/margaret-oncology.mp4. Until then that file is a stand-in animated locally by video/margaret.py.

## Production

Convex hosts everything on the production deployment exciting-oriole-49: the backend at convex.cloud and the built studio at convex.site through @convex-dev/static-hosting. Public guests can load the AssemblyAI sample, play individual words, and edit the transcript. Authorized WorkOS reviewers can transcribe fictional recordings in the organization panel. Convex enforces one request per minute and 20 per UTC day per organization, with an 800 KB limit. Keep ASSEMBLYAI_API_KEY in Convex environment variables. WorkOS is still a staging tenant.

For a release, run `npm run deploy` while logged in to Convex, or with CONVEX_DEPLOY_KEY set to a production key that can deploy, view environment variables and run internal functions. It builds with the production URL, pushes the backend and publishes dist atomically. Unknown extensionless paths serve index.html, which covers the AuthKit /callback. The host ignores Range requests, so load any seekable audio through src/audio.ts. Verify with WAYWARD_URL set to https://exciting-oriole-49.convex.site/ and WAYWARD_BACKEND set to https://exciting-oriole-49.convex.cloud before running npm run smoke. No patient information should be entered.

The 3D scene pulls the two floors apart so both stay visible. Drag to rotate. Eye level uses authored views. Browsers without WebGL get a flat map of both floors. These simulated outcomes cannot certify accessibility or predict individual behavior.

## Checks

- `npm test` runs the graph, parser, letter, handout, floor-plan, link and privacy tests, including every combination of destination, corridor, lift state and sign.
- `npm run build` type-checks the client and builds static assets.
- `npx tsc -p convex --noEmit` checks the backend.
- `node scripts/backend.mjs` checks a running local Convex backend on port 3210.
- `node scripts/smoke.mjs` runs headless Chrome against port 5173. Requires Chrome installed and both local services running.

The hospital geometry is authored in this repository. All voices in public/voice were generated with ElevenLabs. A direction with custom wording has no recording and stays text only. The words in public/reception.wav were timed with AssemblyAI. The demo video source is in video/. See [requirements](PRD.md) and [delivery plan](IMPLEMENTATION.md).
