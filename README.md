# Wayward

[Open the live studio](https://exciting-oriole-49.convex.site/) · [Why it matters](https://exciting-oriole-49.convex.site/why) · [Original scenario](https://exciting-oriole-49.convex.site/?sample=A) · [East lift closure](https://exciting-oriole-49.convex.site/?sample=C)

Test spoken and written directions against a fictional two-floor hospital with five destinations. The studio shows where a route fails, lets reviewers inspect the junction at eye level, fixes the wording, and rechecks every department when a lift closes.

## Run locally

Use Node 24 and npm. Install with `npm ci`. For the browser-only version run `npm run dev -- --host 127.0.0.1 --port 5173 --strictPort` without a VITE_CONVEX_URL. Open http://127.0.0.1:5173/.

For local reactive storage, start `npx convex dev` first in a separate terminal with CONVEX_AGENT_MODE set to anonymous. Keep it running. It provisions the local backend and writes VITE_CONVEX_URL into the ignored .env.local file. Restart Vite after changing the environment. Use the same hostname across tabs.

## Try the demo

1. Three visitors follow the directions to Oncology through both floors. Margaret is lost at the junction because the letter says Oncology and the sign says Cancer Centre. Daniel is stopped by the stairs. Choose Margaret’s view to see the sign from where she stands.
2. Select Fix the directions. All three arrive, and Print for patients makes a large-type handout with a map.
3. Switch off a lift on the model. The same directions now fail, and Fix the directions reroutes everyone.
4. Change any highlighted word in the directions. Every change is tested at once, and Undo goes back.
5. Open the department plate in the headline to see all five. The dots show how many of the three visitors arrive with today’s lifts. Fix all repairs every one that a step-free route can still serve.
6. Open the menu at the top right for everything else.
   - **Use a recording** plays a sample recording that AssemblyAI timed word by word.
   - **Test many letters** checks a whole list, or a CSV file, and fixes it at once.
   - **“I’m lost” codes** prints a QR code for each turn. Anyone who scans one can say they are lost, and a pin appears on the model live. Try it with your own phone.
   - **Your own building** draws any building over its floor plan and tests that. The plan stays in the browser.
   - **Team review** shares decisions with a signed-in WorkOS organization.
   - **Copy link** makes a read-only link. Its settings travel in the link’s fragment, so they never reach a server. Links such as /?sample=C open a built-in Oncology example.
   - **Start over** clears your tests.
7. When all three arrive, the handout prints in English, Spanish, French or Chinese. The translations are fixed phrases that no translator has checked yet.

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
