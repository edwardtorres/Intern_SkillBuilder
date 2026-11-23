# Codex session audit

## November 20, 2026 · Phase 1

- **Built** the local Intern Prep app with 36 exercises, JavaScript and Python runners, a hint ladder and Gemini proxy, the simulated Git terminal, and saved progress.
- **Design** followed the two sketches for the staggered mastery stack and editor-left workspace. Used the screenshot for the CSS fluted glass, oversized type, white practice card, and horizontal rules.
- **Verified** the production build and five automated tests, including 54 exercise cases per language. Browser-checked passing submissions, three-second timeouts, hint and reference unlocks, draft and chat recovery, mastery, scenario grading, the Git terminal, language settings, and the mobile layout.
- **Fixed** the expected answer for Busiest Pickup Window from 12 to 16. The build reports a size warning for the lazy-loaded Monaco editor. The Gemini stream and rate-limit handling passed with simulated responses. A live request requires a key in `server/.env`.

## November 20, 2026 · Dashboard and tutor fixes

- Aligned the skill cards, switched to a smooth navy-to-blue gradient, and replaced the stripe band with one 4 px white divider. Verified all three in the browser.
- Switched the configured test model to Gemini’s standard generation endpoint and retried HTTP 503 once. A direct probe succeeded, but the full tutor request still received Google’s high-demand response. The tutor returned a live reply using Flash-Lite.
- Restored the blank `server/.env.example` template and added the untracked credential copy to Git’s ignore list. A diagnostic surfaced the old key outside Git, so it should be rotated before restarting.
- The production build and all seven tests passed. The existing Monaco bundle size warning remains.

## November 20, 2026 · Live tutor recovery

- Reproduced the timeout on the running app. The API process predated the latest `server/.env` edit, and a separate direct test of the newly selected model also timed out.
- Set the local model to `gemini-3.1-flash-lite` with the existing key. Updated the tutor to load `server/.env` per request and restarted the app on its usual ports.
- Sent a starter question through the browser chat and received a live, exercise-specific Gemini reply. All eight automated tests and the production build passed. The existing Monaco bundle size warning remains.

## November 20, 2026 · Chat controls

- Added a multiline tutor composer. Shift+Enter inserts a line break and Enter sends. Added Clear chat for the current exercise, including while a reply is pending.
- In an isolated browser preview, verified that a multiline message reached the live tutor, clearing persisted after reload, hint usage and the unsent draft were preserved when clearing, and a pending reply was canceled in the chat.
- All eight tests and the production build passed. The existing Monaco bundle size warning remains.

## November 20, 2026 · Phase 2A

- Added the Review Queue, 12 SQLite query exercises, six database concept questions, and timed interviews with saved Gemini rubrics. Dexie version 2 adds the queue and interview stores and backfills eligible reviews from Phase 1 records.
- Reviewed items become due on local calendar days. Three failures before a first solve enqueue the exercise on the third failure. A track interview uses one exercise, and a mock uses one unsolved easy and one unsolved medium DSA exercise.
- Browser-checked SQL preview and submission, a live hint, the query timeout, concept grading, review enrollment and advancement, the due badge, mock submission with live scores, saved history, and expiry with an accelerated QA timer. Fixed a Vite reload on the first SQL run.
- The build and 14 automated tests passed, including the Phase 1 migration, review scheduling, and every SQL reference on both retail datasets. The existing Monaco bundle size warning remains. Behavioral practice and Judge0 remain outside Phase 2A.

## November 20, 2026 · Phase 2B

- Added 12 behavioral prompts, the two-minute response timer, questions-only Gemini feedback, and the STAR Story Bank with dashboard competency coverage. Dexie version 3 adds the story store. Migration tests preserved Phase 1 progress, drafts and chat, plus Phase 2A reviews and interviews.
- Added Java and C++ for all 12 DSA challenges and six new OOP exercises. The local API uses Judge0 for execution and grades both examples and hidden cases. Documented the official Compose setup and cgroup compatibility fix.
- The production build and all 22 tests passed. All 30 native references compiled and passed their examples and hidden cases locally. Browser checks verified live Gemini feedback, saved drafts and feedback, Strong mastery credit, Story Bank persistence and coverage, and the Judge0 offline state.
- No Judge0 URL was configured. Mocked responses covered worker health, polling, grading, compiler errors, and timeouts. Running against the homelab instance remains to be verified after configuration. The existing Monaco bundle size warning remains.

## November 23, 2026 · Phase 3 and v1.0

- Audited all branches and reflogs. The patch scan covered 13 commits, and the raw object scan found no Gemini key or committed private environment file. History was left intact. Configuration now loads once at startup, and the API rejected missing, foreign, and spoofed origins while listening only on IPv4 loopback.
- Made local Java and C++ the default, with optional Judge0, startup toolchain discovery, temporary work directories, compile and run limits, an output cap, and process cleanup. Added eight DSA problems and eight Big-O questions. The build and all 30 offline tests passed, including all 46 native references, all JavaScript and Python references, compiler errors, timeouts, infinite output, and child-process termination. The existing Monaco bundle size warning remains.
- Added Stats, keyboard focus improvements, reduced motion, brighter skill-card labels, and validated JSON backup and restore. Dexie version 4 preserved prior stores and kept legacy hint counts as minimums. Checked the six active tracks at desktop and mobile widths, the Web track’s existing empty state, Review Queue, interview save and retry, chart controls, and backup export and restore. Used separate browser origins for test data.
- The old live tutor returned HTTP 503 for all 16 baseline probes. In a replay, its guard released seven unsafe fixtures, including executable fragments, line-by-line dictation, SQL in prose, and encoded output. The new guard rejected every unsafe fixture. Across live retries, seven of 16 distinct probes returned safe responses, and the other nine received HTTP 503 from Gemini. No live leaks were observed. Live STAR feedback and interview scoring could not be verified during the provider errors.
