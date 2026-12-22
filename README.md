# LCTracker

Track LeetCode submissions automatically and review each problem **7, 14 and 21 days after your first accepted solution**. Missed reviews stay on your dashboard until you solve them.

[Open dashboard](https://lctracker-webapp.vercel.app/dashboard) · [Run locally on macOS, Windows or Linux](LOCAL-SETUP.md)

## Quick start

To use the hosted dashboard, install Git, Node.js 24 and Chrome. Build the extension in Terminal or PowerShell.

```sh
git clone https://github.com/froster02/LCTracker.git
cd LCTracker/leetcode-srs-extension
npm ci
npm run build:prod
```

1. Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked** and select the generated `dist` folder.
2. Open **LeetTracker02** in Chrome and sign in with GitHub. Repository access lets LCTracker back up accepted solutions to your `leettracker02` repository.
3. Refresh LeetCode and submit a solution. Check **History** for the attempt and **Reviews** for its next due date. Use **Sync History** to import earlier attempts.

## Architecture

```mermaid
flowchart TD
    L[LeetCode] -->|Submissions| C[Chrome extension]
    C -->|Sync attempts| A[Next.js dashboard and API]
    G[GitHub OAuth] -->|Sign in| A
    A <-->|Prisma| D[(PostgreSQL)]
    A -->|Accepted solutions| B[GitHub backup]
    A -->|Due reviews| C
```

Chrome can remind you once a day after 9 AM IST. See [email setup](PERSONAL-SETUP.md#turn-on-email) for an optional daily digest.

[Deployment](DEPLOYMENT.md) · [Troubleshooting](LOCAL-SETUP.md#troubleshooting) · MIT license
