# Codex session audit

## November 20, 2026 · Phase 1

- **Built** the local Intern Prep app with 36 exercises, JavaScript and Python runners, a hint ladder and Gemini proxy, the simulated Git terminal, and saved progress.
- **Design** followed the two sketches for the staggered mastery stack and editor-left workspace. Used the screenshot for the CSS fluted glass, oversized type, white practice card, and horizontal rules.
- **Verified** the production build and five automated tests, including 54 exercise cases per language. Browser-checked passing submissions, three-second timeouts, hint and reference unlocks, draft and chat recovery, mastery, scenario grading, the Git terminal, language settings, and the mobile layout.
- **Fixed** the expected answer for Busiest Pickup Window from 12 to 16. The build reports a size warning for the lazy-loaded Monaco editor. The Gemini stream and rate-limit handling passed with simulated responses. A live request requires a key in `server/.env`.

## November 20, 2026 · Dashboard and tutor fixes

- Aligned the skill cards, switched to a smooth navy-to-blue gradient, and replaced the stripe band with one 4 px white divider. Verified all three in the browser.
- Switched Hydrogen to Gemini’s standard generation endpoint with low reasoning, a larger output budget, and one retry for HTTP 503. A direct Hydrogen probe succeeded, but the full tutor request still received Google’s high-demand response. The tutor returned a live reply using Flash-Lite.
- Restored the blank `server/.env.example` template and added the untracked credential copy to Git’s ignore list. A diagnostic surfaced the old key, so it should be rotated before restarting. The active model setting remains Hydrogen.
- The production build and all seven tests passed. The existing Monaco bundle size warning remains.
