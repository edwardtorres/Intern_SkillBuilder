# Intern Prep

A local interview practice app with original retail-themed exercises and a Socratic tutor. It includes 12 JavaScript and Python challenges, 12 SQLite query exercises, 6 database concept questions, 10 OOP questions, 8 Git and Agile scenarios, a simulated Git terminal, and 6 systems and cloud questions.

## Run locally

Install Node.js 24 or newer and run these commands from the project directory.

```powershell
npm ci
npm run dev
```

Open [Intern Prep](http://127.0.0.1:5173/). The frontend uses port 5173 and proxies API requests to port 4318. Keep the same URL to access your saved progress. `npm test` checks the exercise catalog and tutor guard, and `npm run build` type-checks and creates a production build. Stop the development server before running `npm run preview`, which serves the production build on port 4173.

## Enable live tutor chat

1. Create a Gemini API key in [Google AI Studio](https://aistudio.google.com/apikey).
2. Copy `server/.env.example` to `server/.env`. Set `GEMINI_API_KEY` in `server/.env` and keep the example blank. Use `GEMINI_MODEL=gemini-4-hydrogen` for Hydrogen, or keep the default `gemini-3.1-flash-lite`.
3. Start the app with `npm run dev` if it is stopped. The tutor reads `server/.env` on each request, so changes to the key or model take effect on the next message.

The default model is listed with a free standard tier for text as of November 20, 2026. See [Google’s Gemini API pricing](https://aistudio.google.com/docs/pricing#gemini-3.1-flash-lite).

Live chat sends the current problem, draft, test summary, hint level, and recent turns to Gemini through the local proxy. The proxy checks Gemini’s response before releasing it to the chat. The API key and stored reference solution stay on the server during coaching. Built-in hints and practice work without a key.

## Practice and progress

- **Run** checks the examples. **Submit** also checks hidden cases and can earn mastery credit. Results show per-case timing and the first failing input. Expected answers for hidden cases stay out of the results panel.
- **Next hint** opens a nudge, a pattern, and an outline in order. The local reference opens after three failed submissions and marks the exercise as assisted.
- Medium problems count twice as much as easy problems. Solved credit is 100% without a hint, 90% at hint 1, 75% at hint 2, 60% at hint 3, or 50% after revealing the reference.
- IndexedDB stores language settings, drafts, attempts, time spent, chat, and progress in the current browser. Settings includes a progress reset.
- Monaco and Pyodide are served locally. JavaScript and Python run in isolated browser workers with a three-second execution limit after startup. Hidden tests are delivered to the browser on submission for local execution.

## Phase 2A

- **Review Queue** shows due and upcoming problems. Level 2 or 3 hints, revealing a reference, or reaching three failed submissions before a first solve schedule a review for the next local day. A due solve with no hints and at most one failed submission advances the interval to three days, then seven days. A struggle resets the interval to one day. The third clean solve removes the problem from the queue. The menu counts due and overdue items.
- **SQL & Databases** uses a seeded SQLite database in a browser worker with a three-second limit. Open the Task card’s **Retail database schema**, then use **Run** to see a results grid or **Submit** to grade the same query against both retail datasets. Column names are aliases for grading. Exercises that specify sorting check the row order.
- **Interview Mode** runs one track exercise, or a mock with one unsolved easy and one unsolved medium DSA problem. Choose 30 or 45 minutes and write your explanation in **Think out loud**. Submission or expiry saves the work and time, runs the final tests, and requests a four-category Gemini rubric. Finished sessions and review retries are available from **Interview history**. Reopening an expired session finishes it if the app was closed before the timer ended.

## Project layout

| Path | Purpose |
| --- | --- |
| `src/` | React UI, Monaco workspace, workers, and Dexie persistence |
| `content/` | Prompts, examples, starters, hints, question options, and the deterministic retail seed |
| `content/private/` | Hidden cases, reference implementations, and answer keys |
| `server/` | Express API and Gemini proxy |
| `AUDIT.md` | Brief audit after each Codex work session |

To add an exercise, give it a unique ID in the public catalog and add the corresponding grading data under `content/private/`. Run `npm test` to verify the fixtures.

Behavioral practice and a Judge0 adapter for Java and C++ are planned for later phases, along with web and backend questions, a dedicated stats page, and deployment.
