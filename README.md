# LeetcodeAgain

Track LeetCode submissions automatically and review each problem **1, 3, 7, 14 and 30 days after your first accepted solution**. Missed reviews stay on your dashboard until you solve them.

[Open dashboard](https://leetcodeagain.vercel.app/dashboard) · [Run locally on macOS, Windows or Linux](LOCAL-SETUP.md)

## Quick start

1. [Download the Chrome or Brave extension](https://github.com/froster02/LeetcodeAgain/releases/latest/download/LeetcodeAgain-Chrome.zip) and unzip it into a folder you can keep.
2. Open `chrome://extensions` or `brave://extensions`, enable **Developer mode** and choose **Load unpacked**. Select the folder containing `manifest.json`.
3. Click **LeetcodeAgain → Sign in with GitHub**. When the popup shows **Tracking enabled**, refresh any open LeetCode tabs and submit a solution.

Use **Import past submissions → Sync history** for missed attempts. GitHub repository access lets the app back up accepted solutions to `leettracker02`.

**Upgrading?** Replace the files in your existing unpacked folder and click **Reload** on the extension card. Keep only one copy enabled.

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
