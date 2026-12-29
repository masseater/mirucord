import type { dashboardSchemas } from "./dashboard-schemas.ts";

type Schemas = ReturnType<typeof dashboardSchemas>;

type Answer<Name extends keyof Schemas> = Schemas[Name]["Type"];

/** @hime5 dashboard-contract.entrypoint.dashboard-entrypoint */
export interface DashboardEntrypoint extends Rpc.WorkerEntrypointBranded {
  readonly invite: (caller: Headers) => Promise<Answer<"Invite">>;
  readonly dashboard: (caller: Headers) => Promise<Answer<"Dashboard">>;
  readonly guildPage: (caller: Headers, guildId: string) => Promise<Answer<"GuildPage">>;
  readonly forumPosts: (
    caller: Headers,
    target: Readonly<{ guildId: string; channelId: string }>,
  ) => Promise<Answer<"ForumPosts">>;
  readonly consent: (
    caller: Headers,
    input: Readonly<{ guildId: string; noticeChannelId: string }>,
  ) => Promise<Answer<"ConsentResult">>;
  readonly revoke: (caller: Headers, guildId: string) => Promise<Answer<"RevokeResult">>;
  readonly purge: (
    caller: Headers,
    target: Readonly<{ guildId: string; channelId: string }>,
  ) => Promise<Answer<"PurgeResult">>;
  readonly eraseMessages: (caller: Headers, guildId: string) => Promise<Answer<"EraseResult">>;
  readonly disconnect: (caller: Headers, clientId: string) => Promise<Answer<"DisconnectResult">>;
  readonly linkedAccounts: (caller: Headers) => Promise<Answer<"LinkedAccounts">>;
  readonly publishLinkedAccounts: (
    caller: Headers,
    selected: readonly Answer<"ConnectionKey">[],
  ) => Promise<Answer<"PublishResult">>;
  readonly discardLinkedAccounts: (caller: Headers) => Promise<Answer<"DoneResult">>;
  readonly withdrawLinkedAccounts: (caller: Headers) => Promise<Answer<"DoneResult">>;
}
