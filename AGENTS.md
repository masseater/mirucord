# mirucord

Follow `mstyle`, a skill in the `mstyle` plugin of [masseater/skills](github:masseater/skills) that says which skills to load in each situation. The project settings of Claude Code enable that plugin and `mstyle-principles`, and `vp install` puts the other skills in `.agents/skills/`.

mirucord is a hosted service providing read-only MCP servers for Discord servers. Production runs at `https://mirucord.masseater.dev`.

## Tech stack

The base stack is TypeScript 7, Effect, Alchemy and Cloudflare.

## Commands

- `vp run verify` runs every check in this repository except the tests. The pre-push hook runs it.
- `vp run ci` runs verify and every test. The `verify` workflow runs it on each push to main; tests do not run before a push.
- To run one test, run `vp exec vp test run <file>` in that workspace.
- After a change, run `vp test run --since-last-run` at the repository root to run only the tests the change affects.

## Rules

### Way of working

- Write upcoming work and open questions in docs/roadmap.md. Screens and wording follow DESIGN.md.
- Nothing is in real operation or released yet (as of 2026-10-12). Destroying the database or rebuilding the architecture is fine.
- Report to the user only results, and operations only the user can do.
- Do not ask the user to do anything on their own machine. Finish everything in the cloud session.
- When you get one comment on wording or design, review every screen of the app by the same standard.
- Read a workspace's AGENTS.md before changing that workspace.
- The Discord Gateway connection and the HTTP Worker are separate workspaces, and main's CI deploys both.
- Do not land parts ahead of their users; put them in the same PR as the code that uses them.
- Return only facts visible in Discord. Interpreting relationships is the caller's job (Developer Policy 16).
- Remove a feature that nothing uses instead of keeping it (the audit log, invites, server events and thread participants were removed).
- Linked accounts are opt-in `connections` of the member with visibility 1 only. Store only kind, name, verified and the published date, revoke the token after reading, and answer only for people currently in the server.
- Do not collect presence.
- Add features to main stage by stage.

### Expected scale and performance requirements

Base designs, load estimates and cost estimates on the next scale, not the current one.

| Item               | Assumption                      |
| ------------------ | ------------------------------- |
| Servers            | 500                             |
| Members per server | 200 on average, 1,000 at most   |
| Daily users        | Half the members of each server |

| Item                           | Requirement                                                                                                                                                                                         |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Concurrent requests per server | 1,000                                                                                                                                                                                               |
| Total requests                 | 1,000 per second                                                                                                                                                                                    |
| Ingested messages              | 2,000 per server per day                                                                                                                                                                            |
| Response time                  | Handle the load above in parallel and answer each request within 3 minutes of the Worker receiving it. Within that, lower response time and cost are better. Do not rely on the MCP tasks extension |

- Take the per-server member counts, post counts, request counts, and DO row counts, sizes and wall time used in estimates from production through the Cloudflare GraphQL Analytics API and the Discord API, and write the values and the date into the estimate.
- `作業配信` is the name of a server, not a streamer's server.
- Caution: at 500 servers with 2,000 messages per server per day, the guild Durable Objects write about 14.8M rows per day, which costs about $13 per day beyond the included 50M rows per month (measured 2026-11-28). The cause is about 14.8 rows written per message, because Durable Object SQLite bills every index entry as a row written: a `message` insert writes about 10 rows (7 indexes plus the unique id index), and each `phrase_use` row writes a primary key plus 4 indexes. The owner accepted this on 2026-11-28 because nothing is released yet. Before the full release, bring it down by removing indexes (about 11 rows per message, about $9 per day) or by moving message bodies to R2 append files and keeping only a ledger in the Durable Object (about $1 per day), and re-measure the rows written per message first.

### Cloudflare and Alchemy

- The free allowances included in Paid, such as D1, Queues, Workers AI and Durable Objects, may be used. Do not bring up the Free plan's limits.
- Do not pull domains, repository names or strings used to derive keys into constants.
- Keep `APP_NAME` separate from `SERVICE_NAME`.
- Changing `APP_NAME` or a stack name recreates the resources, including Random values. Before renaming a stack, copy its state to the new stack name.
- Work that needs the GitHub Actions Secrets API and the Cloudflare Global API Key, such as applying the `mirucord-ci` stack, is done through Remote Control on the user's PC.

### Docs

- Do not add new files under docs/. Update existing files and remove finished plans and history.
