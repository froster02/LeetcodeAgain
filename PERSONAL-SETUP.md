# LeetcodeAgain personal upgrade

## Activate the changes

1. Deploy this checkout's `webapp` directory to the existing Vercel project, preserving its PostgreSQL and GitHub OAuth configuration. No schema migration is required. See [deployment](DEPLOYMENT.md) for a fresh install. Anyone can sign in with GitHub. Each dashboard is tied to its GitHub account ID.
2. Before upgrading, let the old extension finish syncing pending attempts. In Chrome, open `chrome://extensions`, turn on Developer mode and load the **unzipped** extension folder containing manifest.json. Use a single copy. If already installed, replace the old build in the same folder and click Reload. The bundled build targets https://leetcodeagain.vercel.app. For another domain, run `npm ci` and `PROD_API_BASE=https://your-domain npm run build:prod` in `leetcode-srs-extension`, then load its dist folder.
3. Sign in from the popup with GitHub before submitting. Use separate Chrome profiles for different accounts. Sign into your own LeetCode account and refresh existing LeetCode tabs. Allow Chrome notifications in system settings. The extension checks every 15 minutes after 9 AM India time and on startup, with at most one due reminder per day. Chrome must be running.
4. For past solves, open LeetCode and choose **Import past submissions → Sync history** in the popup. Include the earliest solves you want counted. For a large history, sync in smaller date ranges. Then use **Settings → Rebuild schedule** once to recalculate all saved problems. It preserves notes and existing owner tags. You can download your private JSON log first. It includes solution code when captured.
5. Check History after a real submission. The extension follows LeetCode submit requests and their verdicts in the same tab. Keep it open through judging. Run Code and viewing old results do not count. Use Sync History for other devices, interrupted pages or missed submissions. Imported attempts use LeetCode's available history. Missing metadata may default to Medium or Unknown. Offline attempts stay queued for retry. Signing out pauses uploads. Sign back into the same account to resume its queue.

## Turn on email

Open Settings and copy the LeetcodeAgain **User ID**. Add these server-only production variables to the same Vercel project and redeploy. Never put keys into the extension or a commit.

| Variable | Value |
| --- | --- |
| REMINDER_USER_ID | Your LeetcodeAgain User ID from Settings |
| REMINDER_TO | The inbox that should receive your digest |
| REMINDER_FROM | A sender address authorized in Resend |
| RESEND_API_KEY | Your Resend sending key |
| CRON_SECRET | A new random value, for example from openssl rand -hex 32 |
| AUTH_URL | Your web app's public HTTPS origin |

The daily job targets 03:30 UTC (9 AM IST). Delivery time can vary with the hosting plan. The job skips empty days and problems tagged Friend. It includes the oldest three problems and a link to the full dashboard. Settings reports configuration only. To verify delivery, check the Vercel cron run and Resend delivery log on a due day. A provider error returns HTTP 502. The daily request key helps avoid duplicate sends.

[Managing Vercel Cron](https://vercel.com/docs/cron-jobs/manage-cron-jobs) · [Resend idempotency](https://resend.com/docs/dashboard/emails/idempotency-keys)

## Daily routine

A January 1 first solve schedules January 8, 15 and 22. Only an accepted resubmission on or after a due date earns credit. If January 8 slips to January 10, January 15 stays fixed. If several reviews are overdue, only one stage can count per problem per calendar day. Extra attempts are still logged.

Start with the oldest due problem. Before reading your notes, explain the approach and its time complexity out loud. If you needed a hint, write one sentence about the missed clue. Aim for three reviews or everything due if fewer. Overdue work stays visible. Mastered means three qualifying reviews, not guaranteed recall.

## Local checks

- In webapp, run `npm ci`, `npx prisma generate`, `npx tsx --test tests/*.js`, `npx tsc --noEmit` and `npm run build -- --webpack`.
- In leetcode-srs-extension, run `npm ci`, `npm run build:prod` and `node --test tests/*.cjs`.
- Automated checks simulate LeetCode verdicts, browser notifications and the email provider. A live account, database and email delivery still need a production smoke test.
