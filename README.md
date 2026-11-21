# Intern Prep

A local interview practice app with original retail-themed exercises and a Socratic tutor. Practice 12 DSA challenges, 12 SQLite queries, 6 database concepts, 12 behavioral prompts, 10 OOP questions, 6 Java and C++ OOP exercises, 8 Git and Agile scenarios, and 6 systems and cloud questions.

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
- Medium problems count twice as much as easy problems. Solved credit is 100% without a hint, 90% at hint 1, 75% at hint 2, 60% at hint 3, or 50% after revealing the reference. Behavioral mastery is the percentage of prompts that have earned a Strong rating.
- IndexedDB stores language settings, drafts, attempts, time spent, chat, and progress in the current browser. Settings includes a progress reset.
- Monaco and Pyodide are served locally. JavaScript and Python run in isolated browser workers with a three-second execution limit after startup. Hidden tests are delivered to the browser on submission for local execution.

## Phase 2A

- **Review Queue** shows due and upcoming problems. Level 2 or 3 hints, revealing a reference, or reaching three failed submissions before a first solve schedule a review for the next local day. A due solve with no hints and at most one failed submission advances the interval to three days, then seven days. A struggle resets the interval to one day. The third clean solve removes the problem from the queue. The menu counts due and overdue items.
- **SQL & Databases** uses a seeded SQLite database in a browser worker with a three-second limit. Open the Task card’s **Retail database schema**, then use **Run** to see a results grid or **Submit** to grade the same query against both retail datasets. Column names are aliases for grading. Exercises that specify sorting check the row order.
- **Interview Mode** runs one track exercise, or a mock with one unsolved easy and one unsolved medium DSA problem. Choose 30 or 45 minutes and write your explanation in **Think out loud**. Submission or expiry saves the work and time, runs the final tests, and requests a four-category Gemini rubric. Finished sessions and review retries are available from **Interview history**. Reopening an expired session finishes it if the app was closed before the timer ended.

## Behavioral practice

- Open **Behavioral** to practice AutoZone and internship motivation, teamwork, conflict, setbacks, leadership, deadlines, learning, user focus, and technical projects. Type an answer and optionally start the two-minute timer. **Get feedback** sends the answer to Gemini using the existing server settings and returns a rating and five coaching questions. Drafts and feedback are saved in the browser.
- Open **Story Bank** from the dashboard or Behavioral track to save and edit your own STAR stories. Select the competencies each story covers to update the dashboard’s coverage. Saved stories stay in the browser.

## Self-host Judge0 CE

Java and C++ appear in DSA workspaces when the local API can reach a Judge0 worker and find the corresponding compiler. The OOP track has three Java exercises and three C++ exercises. Judge0 runs your code, and the local API grades the results. Each submission has a three-second CPU limit. JavaScript and Python continue to run in the browser.

1. Use a dedicated Linux VM on your homelab with Docker Engine and Docker Compose. Judge0 CE v1.13.1 recommends Ubuntu 22.04. For the cgroup v2 compatibility fix, add `systemd.unified_cgroup_hierarchy=0` to the existing `GRUB_CMDLINE_LINUX` value in `/etc/default/grub`, run `sudo update-grub`, and reboot the VM. Run `stat -fc %T /sys/fs/cgroup` afterward. The result should differ from `cgroup2fs`. [Official Judge0 CE deployment and host requirements](https://github.com/judge0/judge0/releases/tag/v1.13.1)
2. Download the official v1.13.1 package, which includes the Compose file and `judge0.conf`.

   ```bash
   curl -fLO https://github.com/judge0/judge0/releases/download/v1.13.1/judge0-v1.13.1.zip
   unzip judge0-v1.13.1.zip
   cd judge0-v1.13.1
   ```

3. Set separate strong values for `REDIS_PASSWORD`, `POSTGRES_PASSWORD`, and `AUTHN_TOKEN` in `judge0.conf`. Keep the default authentication header (`X-Auth-Token`). Set `ENABLE_NETWORK=false` and `ALLOW_ENABLE_NETWORK=false` to disable network access for submissions. Keep compiler options enabled for the C++17 flag. Restrict TCP 2358 to the Intern Prep machine on your LAN or VPN. The supplied Compose services require privileged containers, so use the dedicated VM and keep the API off the public internet. [Official Judge0 configuration](https://github.com/judge0/judge0/blob/v1.13.1/judge0.conf)
4. Start the database and Redis, wait for them to initialize, then start the API and workers. Check that `/workers` reports an available worker and `/languages` lists Java and C++.

   ```bash
   docker compose up -d db redis
   sleep 10
   docker compose up -d
   docker compose ps
   read -rs -p 'Judge0 auth token: ' judge0_token
   curl -fsS -H "X-Auth-Token: $judge0_token" http://127.0.0.1:2358/workers
   curl -fsS -H "X-Auth-Token: $judge0_token" http://127.0.0.1:2358/languages
   unset judge0_token
   ```

5. Add the Judge0 URL and matching token to `server/.env` on your Intern Prep machine. Keep your Gemini settings in the same file. Java and C++ will become available when the next health check passes.

   ```dotenv
   JUDGE0_URL=http://192.168.1.50:2358
   JUDGE0_AUTH_TOKEN=your-judge0-auth-token
   ```

`npm test` covers the Judge0 protocol with mocked responses. To compile and run all 30 reference programs locally, run `node scripts/check-native.mjs` with a JDK that supports `javac --release 13` and a C++17-capable `g++`. Set `JAVAC_PATH`, `JAVA_PATH`, or `CXX` if the tools are outside your PATH.

## Project layout

| Path | Purpose |
| --- | --- |
| `src/` | React UI, Monaco workspace, workers, and Dexie persistence |
| `content/` | Prompts, examples, starters, hints, question options, and the deterministic retail seed |
| `content/private/` | Hidden cases, reference implementations, and answer keys |
| `server/` | Express API, Gemini and Judge0 proxies, and native grading |
| `AUDIT.md` | Brief audit after each Codex work session |

To add an exercise, give it a unique ID in the public catalog and add the corresponding grading data under `content/private/`. Run `npm test` to verify the fixtures.

Web and backend questions, a dedicated stats page, and deployment are planned for later phases.
