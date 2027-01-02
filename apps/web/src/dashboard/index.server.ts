import type { DashboardEntrypoint } from "@repo/dashboard-util-contract";
import { WorkerEntrypoint } from "cloudflare:workers";
import { Effect } from "effect";

import type { Database } from "#/db/index.server";
import { baseRun, sampledCall } from "#/observability/index.server";

import {
  Caller,
  consentTo,
  disconnectFor,
  eraseMessagesFor,
  loadDashboard,
  loadForumPosts,
  loadGuildPage,
  loadInvite,
  purgeFor,
  revokeFor,
} from "./core/index.server.ts";
import {
  discardDraftFor,
  loadLinkedAccountsPage,
  publishFor,
  withdrawFor,
} from "./linked-accounts/index.server.ts";

const answer =
  (method: string, caller: Headers) =>
  <Value>(effect: Effect.Effect<Value, never, Caller | Database>): Promise<Value> =>
    effect.pipe(
      Effect.provideService(Caller, caller),
      (call) => sampledCall({ method, caller }, call),
      baseRun,
    );

type Method<Name extends keyof DashboardEntrypoint> = DashboardEntrypoint[Name];

type Input<Name extends keyof DashboardEntrypoint> = Parameters<Method<Name>>[1];

type Answer<Name extends keyof DashboardEntrypoint> = ReturnType<Method<Name>>;

export class Dashboard extends WorkerEntrypoint implements DashboardEntrypoint {
  readonly #answer = answer;

  public invite(caller: Headers): Answer<"invite"> {
    return this.#answer("invite", caller)(loadInvite);
  }

  public dashboard(caller: Headers): Answer<"dashboard"> {
    return this.#answer("dashboard", caller)(loadDashboard);
  }

  public guildPage(caller: Headers, guildId: Input<"guildPage">): Answer<"guildPage"> {
    return this.#answer("guildPage", caller)(loadGuildPage(guildId));
  }

  public forumPosts(caller: Headers, target: Input<"forumPosts">): Answer<"forumPosts"> {
    return this.#answer("forumPosts", caller)(loadForumPosts(target));
  }

  public consent(caller: Headers, input: Input<"consent">): Answer<"consent"> {
    return this.#answer("consent", caller)(consentTo(input));
  }

  public revoke(caller: Headers, guildId: Input<"revoke">): Answer<"revoke"> {
    return this.#answer("revoke", caller)(revokeFor(guildId));
  }

  public purge(caller: Headers, target: Input<"purge">): Answer<"purge"> {
    return this.#answer("purge", caller)(purgeFor(target));
  }

  public eraseMessages(caller: Headers, guildId: Input<"eraseMessages">): Answer<"eraseMessages"> {
    return this.#answer("eraseMessages", caller)(eraseMessagesFor(guildId));
  }

  public disconnect(caller: Headers, clientId: Input<"disconnect">): Answer<"disconnect"> {
    return this.#answer("disconnect", caller)(disconnectFor(clientId));
  }

  public linkedAccounts(caller: Headers): Answer<"linkedAccounts"> {
    return this.#answer("linkedAccounts", caller)(loadLinkedAccountsPage);
  }

  public publishLinkedAccounts(
    caller: Headers,
    selected: Input<"publishLinkedAccounts">,
  ): Answer<"publishLinkedAccounts"> {
    return this.#answer("publishLinkedAccounts", caller)(publishFor(selected));
  }

  public discardLinkedAccounts(caller: Headers): Answer<"discardLinkedAccounts"> {
    return this.#answer("discardLinkedAccounts", caller)(discardDraftFor);
  }

  public withdrawLinkedAccounts(caller: Headers): Answer<"withdrawLinkedAccounts"> {
    return this.#answer("withdrawLinkedAccounts", caller)(withdrawFor);
  }
}
