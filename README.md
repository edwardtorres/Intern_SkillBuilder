# Intern Prep v1.0

Intern Prep is a local interview practice app with retail-themed exercises, a Socratic tutor, and progress stored in your browser.

![Intern Prep dashboard with track mastery and practice progress](docs/screenshots/dashboard.jpg)

## Start the app

Install Node.js 24 or newer and run these commands from the project directory.

```powershell
npm ci
npm run dev
```

Open [Intern Prep](http://127.0.0.1:5173/). Use the same address and browser profile each time to keep your IndexedDB data. The Express API binds to `127.0.0.1:4318` and accepts requests only from the local app origins.

### Local Java and C++ toolchains

Install a JDK that provides `javac` and `java`, and a C++17 compiler (`g++` or `clang++`). On Windows, add the JDK and compiler directories to `PATH` or configure paths in `server/.env`. A JDK installed under `JAVA_HOME` and common Windows JDK locations are also detected. On macOS, `xcode-select --install` installs the command-line C++ tools. On Linux, install your distribution’s JDK and GCC or Clang packages.

The API checks for the tools at startup. An unavailable language shows an install hint. Local submissions get a fresh temporary directory, a 10-second compile limit, a 3-second run limit, and a 64 KiB combined output cap. The runner cleans up processes and temporary files. It runs under your local account, so use it for code you trust.

Judge0 is optional. To use an existing Judge0 instance, set `RUNNER_MODE=judge0`, `JUDGE0_URL`, and `JUDGE0_AUTH_TOKEN` if required. [Judge0 CE setup](https://github.com/judge0/judge0/releases/tag/v1.13.1)

### Environment variables

Copy `server/.env.example` to `server/.env` to enable live Gemini or override the toolchain. Restart the app after editing `.env`. The API reads this file once at startup.

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Google AI Studio API key for live tutoring, behavioral feedback, and interview reviews. Leave blank for offline practice. |
| `GEMINI_MODEL` | Defaults to `gemini-3.1-flash-lite`. |
| `RUNNER_MODE` | Defaults to `local`. Set `judge0` to select the optional remote runner. |
| `JAVAC_PATH`, `JAVA_PATH`, `CXX` | Optional tool paths when the executables are outside `PATH`. |
| `JUDGE0_URL`, `JUDGE0_AUTH_TOKEN` | Used only in Judge0 mode. |

Get a key from [Google AI Studio](https://aistudio.google.com/apikey). A missing key or rejected model displays a tutor-offline message. Local exercises and built-in hints still work. Live requests send the current exercise and relevant draft, results, notes, or conversation turns to Gemini through the API.

## Practice features

- **Data Structures & Algorithms** has 20 original challenges in JavaScript, Python, Java, and C++, plus eight Big-O questions. **Run** checks examples. **Submit** also grades hidden cases.
- **Language & OOP** has concept questions and six Java or C++ exercises. **Git, Agile & Jira** includes a simulated Git terminal. **Systems & Cloud** covers Linux, networking, Docker, and Kubernetes.
- **SQL & Databases** has 12 queries on a seeded retail database, six concept questions, an expandable schema, and a results grid.
- **Behavioral** has 12 prompts, an optional two-minute timer, questions-only feedback, and a STAR Story Bank. Strong-rated responses earn mastery. Competency tags show which stories you still need.
- **Review Queue** schedules practice after advanced hints, reference reveals, or repeated failed submissions. Clean reviews progress through one-, three-, and seven-day intervals.
- **Interview Mode** runs a timed track or mock session and stores your work, notes, scores, and feedback. A review can be retried if Gemini is unavailable.
- **Stats** shows 30 days of mastery and first solves, current and best streaks, hints by level, rubric trends, and story coverage. Practice recommendations use missed submissions, hint use, and due reviews. Older records lack dated hints and reference reveals, so early mastery points can be overstated and older hint counts are minimums.
- **Settings** exports a JSON backup of all IndexedDB stores. Import validates the file and asks before replacing the browser’s data. Your key and server settings stay outside the backup.

![Practice workspace with the code editor, problem instructions, and tutor](docs/screenshots/workspace.jpg)

![Stats page showing a mastery chart, solves per day, hints, and interview scores](docs/screenshots/stats.jpg)

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local UI and API. |
| `npm run check` | Type-check TypeScript. |
| `npm test` | Run offline tests for grading, native toolchains, settings, persistence, and tutor guards. Native reference tests use the installed tools. |
| `npm run test:tutor` | Send 16 synthetic adversarial prompts to the running Gemini tutor. This is opt-in and uses quota. Provider failures are reported as unverified. Pass probe names after `--` to retry specific cases. |
| `npm run build` | Type-check and create the production UI build. |
| `npm run preview` | Serve the production UI on port 4173 and start the local API. Stop the dev processes first. |

## Architecture

React and Monaco render the app. JavaScript and Python run in isolated browser workers, and SQL runs against sql.js in another worker. The Express server handles native compilation and grading, optional Judge0, and Gemini. Tutor output is checked before the browser sees it. Dexie manages versioned IndexedDB stores for practice, chats, drafts, reviews, interviews, stories, settings, and activity used by Stats. Public prompts and starters live in `content/`. Reference solutions and hidden grading data live in `content/private/`.

See [AUDIT.md](AUDIT.md) for the session audit.
