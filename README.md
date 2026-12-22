# LCTracker

Track LeetCode attempts, revisit problems on **days 7, 14 and 21**, and see what to practise today. Each GitHub account has its own dashboard. Chrome shows the extension as **LeetTracker02**.

[Open the hosted dashboard](https://lctracker-webapp.vercel.app/dashboard) · [Local setup](#local-setup) · [Architecture](#architecture) · [Troubleshooting](#troubleshooting)

| What you want | Where to start |
| --- | --- |
| Use the hosted app with automatic tracking | Follow [Hosted setup](#hosted-setup). You only need Git, Node.js, Chrome and your accounts. |
| Run the dashboard, database and extension on your computer | Follow [Local setup](#local-setup). No Vercel account required. |
| Deploy your own instance | See [Deployment](DEPLOYMENT.md) and [reminder configuration](PERSONAL-SETUP.md#turn-on-email). |

## Hosted setup

Install [Git](https://git-scm.com/install/), [Node.js 24 with npm](https://nodejs.org/en/download) and [Chrome](https://www.google.com/chrome/). Run these commands in Terminal on macOS or Linux, or PowerShell on Windows.

```sh
git clone https://github.com/froster02/LCTracker.git
cd LCTracker/leetcode-srs-extension
npm ci
npm run build:prod
```

Sign in at the [hosted dashboard](https://lctracker-webapp.vercel.app/dashboard), then skip to [Connect Chrome](#connect-chrome). The production build targets this site. The development build targets your computer. They store data in separate databases.

## Local setup

Use a **new local database** for development. The development server includes a test login. Keep it on your computer and keep production credentials out of this setup.

### 1. Install the tools for your OS

Use Node.js **24.x** with its bundled npm. The instructions below use PostgreSQL 16 in Docker so that all three platforms run the same database. If you already have PostgreSQL, you can use a dedicated empty database and skip all Docker commands.

#### macOS

1. Open **Terminal**. Run `git --version` and accept the Command Line Tools installation if prompted.
2. Install the [Node.js 24 macOS installer](https://nodejs.org/en/download), [Chrome](https://www.google.com/chrome/) and [Docker Desktop for Mac](https://docs.docker.com/desktop/setup/install/mac-install/). Choose the Docker download for Apple silicon or Intel under **Apple menu → About This Mac**.
3. Start Docker Desktop, wait for its engine to run, then open a new Terminal window.

#### Windows

1. Install [Git for Windows](https://git-scm.com/download/win), [Node.js 24 for Windows](https://nodejs.org/en/download), [Chrome](https://www.google.com/chrome/) and [Docker Desktop for Windows](https://docs.docker.com/desktop/setup/install/windows-install/).
2. Follow Docker Desktop's WSL 2 setup prompts. Restart if prompted, start Docker Desktop and use Linux containers.
3. Open **PowerShell**. If PowerShell blocks scripts, use `npm.cmd` and `npx.cmd` in place of `npm` and `npx` below. Save configuration files as plain text without a `.txt` suffix.

#### Linux

1. On Ubuntu or Debian, run `sudo apt update` followed by `sudo apt install -y git`. On Fedora, use `sudo dnf install git`.
2. Follow the [Node.js 24 Linux instructions](https://nodejs.org/en/download) for your shell. Install [Chrome](https://www.google.com/chrome/) or a Chromium browser with Manifest V3 support.
3. Install [Docker Engine for your distribution](https://docs.docker.com/engine/install/). On a systemd host, start it with `sudo systemctl start docker`. If your account requires elevated access to Docker, prefix only the `docker` commands below with `sudo`.

#### Check your tools

```sh
git --version
node --version
npm --version
docker version
```

Expect Node `v24.x` and both **Client** and **Server** details from Docker. If Docker only prints client information, start the engine before continuing.

### 2. Clone the project and start PostgreSQL

In **terminal 1**, run the following once. If you already cloned the repository, open its `LCTracker` directory and skip the first two lines.

```sh
git clone https://github.com/froster02/LCTracker.git
cd LCTracker
docker run -d --name lctracker-pg -p 127.0.0.1:5433:5432 -e POSTGRES_USER=lctracker -e POSTGRES_PASSWORD=local_dev_only -e POSTGRES_DB=lctracker -v lctracker-data:/var/lib/postgresql/data postgres:16-alpine
docker exec lctracker-pg pg_isready -U lctracker -d lctracker
```

Wait for **accepting connections**. Repeat the last command if PostgreSQL is still starting. Port `5433` is local to this computer. The named volume keeps your data between restarts. The sample password is for this local container only.

### 3. Configure the web app

From the repository root in terminal 1, install dependencies and generate a fresh secret.

```sh
cd webapp
npm ci
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Copy [the template](webapp/.env.example) with the command for your shell.

| Shell | Command inside `webapp` |
| --- | --- |
| macOS or Linux | `cp .env.example .env.local` |
| Windows PowerShell | `Copy-Item .env.example .env.local` |

Open `webapp/.env.local` in a text editor. Paste the generated value after `AUTH_SECRET=`. Keep it stable across restarts. The app also uses it to encrypt stored GitHub tokens.

| Variable | Local value |
| --- | --- |
| `DATABASE_URL` | The template matches the Docker command. For an existing database, supply your own PostgreSQL URL. |
| `AUTH_URL` | `http://localhost:3000` |
| `AUTH_SECRET` | The random value generated above |
| `GITHUB_ID` | Client ID from your **local** GitHub OAuth App |
| `GITHUB_SECRET` | Client secret from the same OAuth App |

**For GitHub sign-in**, create a separate [GitHub OAuth App](https://github.com/settings/applications/new). Use these exact values and keep your hosted app's callback unchanged.

| GitHub field | Value |
| --- | --- |
| Application name | LCTracker Local |
| Homepage URL | `http://localhost:3000` |
| Authorization callback URL | `http://localhost:3000/api/auth/callback/github` |

Click **Register application**, copy the client ID and generate a client secret. Put both in `.env.local`. Keep secrets out of Git and the Chrome extension.

**For a dashboard-only trial**, leave both GitHub fields empty. In step 4 use the development test login. This path skips GitHub authorization and solution backups.

### 4. Create the tables and start the dashboard

Still in `webapp`, check that `DATABASE_URL` points to your local database. These commands explicitly load `.env.local` because the repository's Prisma configuration skips automatic environment loading.

```sh
node --env-file=.env.local node_modules/prisma/build/index.js db push
npm run dev -- --hostname localhost --port 3000
```

Prisma creates the tables and generates the client. Keep terminal 1 running. Open [localhost:3000](http://localhost:3000) and select **Sign in with GitHub**. For the trial, open [the development sign-in page](http://localhost:3000/auth/signin) and select **Dev: Sign in as Test User**.

You should see the **Reviews**, **Overview** and **History** tabs. Use `localhost` consistently for the web app, OAuth callback and extension.

### 5. Build the local extension

Open **terminal 2** in the repository root, alongside `webapp`.

```sh
cd leetcode-srs-extension
npm ci
npm run build
```

Check that `dist/manifest.json` exists. The build script sets the API URL and Chrome permissions together. For local development, the extension expects `http://localhost:3000`.

## Connect Chrome

1. Go to `chrome://extensions`, enable **Developer mode** and select **Load unpacked**.
2. Choose **`LCTracker/leetcode-srs-extension/dist`**, the directory containing the generated manifest. Enable only one copy of LCTracker.
3. Pin **LeetTracker02**. Open the popup and click **Sign in with GitHub**. The browser tab connects your dashboard session to the extension. Wait for **Signed in**.
4. Sign in at [LeetCode](https://leetcode.com/) in the same Chrome profile. Refresh any problem tabs you opened before installation.
5. Submit a solution and leave the tab open until the verdict appears. **Run Code** alone does not count. Open **History** to check the attempt. An accepted solution also creates a row under **Reviews**.

For older solves, keep a signed-in LeetCode tab open and select a date range in **Sync History**. Include the earliest solve for each problem you want to track. **Settings → Rebuild schedule** replays stored attempts while preserving notes.

> GitHub sign-in requests repository access for backups. An accepted submission with available code can write to your GitHub repository even when you run locally or import history. LCTracker creates `leettracker02` as private if missing. Check the visibility of an existing repository before syncing.

## How reviews work

All review dates use **India Standard Time (UTC+05:30)**. The first accepted submission sets day zero.

| Example | What happens |
| --- | --- |
| January 1 | First accepted solution. Day 7 is scheduled. |
| January 8 | First review. Solve again to advance to day 14. |
| January 15 | Second review. Solve again to advance to day 21. |
| January 22 | Third review. An accepted solution marks the problem mastered. |

An early solve or failed attempt stays in History without advancing the schedule. A missed review remains due. If you complete January 8's review on January 10, the next date stays January 15. If multiple dates have passed, you can earn one review per problem per calendar day.

The dashboard shows the oldest due problems first. The daily goal is up to three reviews. Expand the queue to see the rest. **Settings → Download log** exports attempts, captured code, notes and review state as JSON.

## Architecture

The dashboard and API run in one Next.js app. Chrome talks to the API, which reads and writes PostgreSQL through Prisma.

```mermaid
flowchart TD
    GH["GitHub OAuth"] <-->|Sign in| WEB["Next.js dashboard and Auth.js"]
    WEB -->|Session authorizes extension| EXT["Chrome service worker"]
    LC["LeetCode submit and verdict"] --> CAP["Page interceptor and content script"]
    CAP -->|Attempt| EXT
    HIST["LeetCode history import"] --> EXT
    EXT -->|Queued attempts or history batches| API["Next.js API routes"]
    WEB <-->|Session cookie| API
    API <-->|Prisma| DB[("PostgreSQL")]
    API -->|Accepted attempts| REV["Review scheduler"]
    REV -->|Milestones| DB
    API -->|Accepted code when available| BACKUP["GitHub solution repository"]
    EXT -->|Check due reviews| API
    EXT -->|Due after 9 AM IST| ALERT["Chrome notification"]
    CRON["Vercel Cron"] -->|Daily request| MAIL["Email reminder route"]
    MAIL -->|Read due reviews| DB
    MAIL -->|When reviews are due| RESEND["Resend email"]
```

### Components

| Component | Responsibility |
| --- | --- |
| [Content scripts](leetcode-srs-extension/src/content/) | Observe submission requests and match the verdict to the submission ID. Pass attempts from the page to the extension. |
| [Service worker](leetcode-srs-extension/src/background/) | Stores pending attempts in Chrome, retries uploads, imports history, handles extension sign-in and checks reminders. |
| [Popup](leetcode-srs-extension/src/popup/) | Shows connection and queue status, starts history imports and opens the dashboard. |
| [Auth.js](webapp/src/lib/auth.ts) | Associates each GitHub account ID with a local user ID. The dashboard uses a session cookie. The extension receives a separate API key. |
| [Dashboard](webapp/src/app/dashboard/) | Displays the review queue, schedule, notes, attempt history and analytics. |
| [API routes](webapp/src/app/api/) | Authenticate requests, save attempts, update statistics and return account-specific data. |
| [Prisma schema](webapp/prisma/schema.prisma) | Defines PostgreSQL tables for users, submissions including captured code, statistics, review state and API key hashes. |
| [Review engine](webapp/src/lib/reviews.ts) | Replays accepted attempts chronologically using the [day rules](webapp/src/lib/schedule.ts). |
| [GitHub backup](webapp/src/lib/github-sync.ts) | Attempts to save accepted solutions and metadata. A backup failure does not undo the database record. |
| [Email route](webapp/src/app/api/cron/reviews/route.ts) | Uses the configured account's due reviews to compose one daily digest. |

### From submission to review

```mermaid
sequenceDiagram
    participant L as LeetCode
    participant C as Chrome extension
    participant A as LCTracker API
    participant P as PostgreSQL
    participant D as Dashboard
    L->>C: Submission ID and final verdict
    C->>C: Save attempt to local queue
    C->>A: POST /api/submissions with x-api-key
    A->>P: Store attempt once per user and submission ID
    alt Accepted
        A->>P: Read accepted history for the problem
        P-->>A: Attempts in date order
        A->>P: Save next review or mastery
    else Unsuccessful
        A->>A: Keep review stage unchanged
    end
    A->>P: Update statistics
    A-->>C: Acknowledge saved or duplicate attempt
    C->>C: Remove acknowledged attempt
    D->>A: GET /api/reviews on focus or refresh
    A-->>D: Return this user's schedule
```

History imports use `POST /api/sync/history` and the same review engine. If an upload fails, the worker keeps the attempt for retry. Wait for zero pending attempts before signing out because explicit sign-out clears the queue.

## Reminders

- **Chrome** checks at browser startup and every 15 minutes. It can show one reminder per day after 9 AM IST when reviews are due. Keep Chrome running, allow notifications and keep the local server running if you use the local build.
- **Email** is optional. [Vercel Cron](webapp/vercel.json) targets 03:30 UTC daily. The route requires `CRON_SECRET`, `RESEND_API_KEY`, `REMINDER_FROM`, `REMINDER_TO` and `REMINDER_USER_ID`. It supports one configured recipient per deployment. Running `npm run dev` does not start a cron scheduler. See [email setup](PERSONAL-SETUP.md#turn-on-email).

## Stop and restart

Stop the dev server with **Ctrl+C**. To stop the database, run `docker stop lctracker-pg`. Next time, start Docker and run these from the repository root.

```sh
docker start lctracker-pg
cd webapp
npm run dev -- --hostname localhost --port 3000
```

Chrome keeps the installed extension. After editing extension files, rebuild with `npm run build` or `npm run build:prod` in `leetcode-srs-extension`, click **Reload** at `chrome://extensions` and refresh LeetCode tabs.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Docker says the container name is taken | Run `docker start lctracker-pg` instead of repeating `docker run`. |
| Port 5433 is busy | Pick another host port in the Docker command and use the same port in `DATABASE_URL`. Keep the container port at 5432. |
| Prisma cannot find `DATABASE_URL` | Run the step 4 command from `webapp`. Check the exact filename `.env.local` and verify that PostgreSQL is accepting connections. |
| GitHub reports a callback mismatch | Match the local OAuth App callback exactly, including `http`, port 3000 and `/api/auth/callback/github`. Restart Next.js after editing the environment file. |
| The extension opens the wrong dashboard | Rebuild for the intended environment, reload the unpacked extension and reconnect it. |
| An attempt is missing | Check the popup's account and pending count, make sure the server is reachable, then use **Sync History** for the missing dates. |
| The extension disconnects | Sign in again from the popup. Connecting another extension instance for the same account revokes the previous extension key. |

## Development checks

Run these from `webapp` after setup.

```sh
npx tsc --noEmit
npx tsx --test tests/schedule.test.js tests/email.test.js
```

From `leetcode-srs-extension`, run the following.

```sh
npm run build
node --test tests/capture.cjs
```

## License

MIT
