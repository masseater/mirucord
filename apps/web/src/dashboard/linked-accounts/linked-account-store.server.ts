import { asc, eq } from "drizzle-orm";
import { Array, DateTime, Effect, Option, pipe } from "effect";

import { connectionsTokenOf, forgetConnectionsToken } from "#/auth/index.server";
import type { TokenOwner } from "#/auth/index.server";
import { atomic, query, linkedAccount } from "#/db/index.server";
import type { Batched, Database, DrizzleDatabase } from "#/db/index.server";
import { listPublicConnections, revokeUserToken } from "#/discord/index.server";
import type { PublicConnection } from "#/discord/index.server";

/** @hime5 web.features.dashboard.linked-accounts.api.linked-account-store-server.linked-choice */
export type LinkedChoice = PublicConnection & Readonly<{ published: boolean }>;

/** @hime5 web.features.dashboard.linked-accounts.api.linked-account-store-server.linked-accounts */
export type LinkedAccounts =
  | Readonly<{ status: "idle"; published: readonly PublicConnection[] }>
  | Readonly<{
      status: "choosing";
      published: readonly PublicConnection[];
      choices: readonly LinkedChoice[];
    }>;

/** @hime5 web.features.dashboard.linked-accounts.api.linked-account-store-server.connection-key */
export type ConnectionKey = Readonly<{ type: string; name: string }>;

/** @hime5 web.features.dashboard.linked-accounts.api.linked-account-store-server.publish-input */
export type PublishInput = Readonly<{ owner: TokenOwner; selected: readonly ConnectionKey[] }>;

/** @hime5 web.features.dashboard.linked-accounts.api.linked-account-store-server.publish-result */
export type PublishResult =
  | Readonly<{ status: "published"; count: number }>
  | Readonly<{ status: "expired" }>;

const sameKey =
  (left: ConnectionKey) =>
  (right: ConnectionKey): boolean =>
    left.type === right.type && left.name === right.name;

const isAmong =
  (keys: readonly ConnectionKey[]) =>
  (key: ConnectionKey): boolean =>
    pipe(keys, Array.some(sameKey(key)));

const readPublished = (
  userId: string,
): Effect.Effect<readonly PublicConnection[], never, Database> =>
  query((db) =>
    db
      .select({
        type: linkedAccount.type,
        name: linkedAccount.name,
        verified: linkedAccount.verified,
      })
      .from(linkedAccount)
      .where(eq(linkedAccount.userId, userId))
      .orderBy(asc(linkedAccount.type), asc(linkedAccount.name)),
  );

const discardToken =
  (owner: TokenOwner) =>
  (accessToken: string): Effect.Effect<void, never, Database> =>
    revokeUserToken(accessToken).pipe(
      Effect.catchTag("DiscordRequestError", () =>
        Effect.logWarning("Could not revoke connections token"),
      ),
      Effect.andThen(forgetConnectionsToken(owner)),
    );

const choicesOf =
  (published: readonly PublicConnection[]) =>
  (available: readonly PublicConnection[]): readonly LinkedChoice[] =>
    pipe(
      available,
      Array.map((connection) => ({
        ...connection,
        published: isAmong(published)(connection),
      })),
    );

const choosingOf =
  (owner: TokenOwner) =>
  (published: readonly PublicConnection[]) =>
  (accessToken: string): Effect.Effect<LinkedAccounts, never, Database> =>
    listPublicConnections(accessToken).pipe(
      Effect.map((available): LinkedAccounts => ({
        status: "choosing",
        published,
        choices: choicesOf(published)(available),
      })),
      Effect.catchTag("DiscordRequestError", () =>
        Effect.logWarning("Could not list connections").pipe(
          Effect.andThen(forgetConnectionsToken(owner)),
          Effect.as<LinkedAccounts>({ status: "idle", published }),
        ),
      ),
    );

export const loadLinkedAccounts = (
  owner: TokenOwner,
): Effect.Effect<LinkedAccounts, never, Database> =>
  Effect.all([readPublished(owner.userId), connectionsTokenOf(owner)], { concurrency: 1 }).pipe(
    Effect.flatMap(([published, token]) =>
      Option.match(token, {
        onNone: () => Effect.succeed<LinkedAccounts>({ status: "idle", published }),
        onSome: choosingOf(owner)(published),
      }),
    ),
    Effect.withSpan("loadLinkedAccounts"),
  );

const insertOf =
  (db: DrizzleDatabase, { userId, discordUserId }: TokenOwner, now: DateTime.Utc) =>
  (connection: PublicConnection): Batched =>
    db
      .insert(linkedAccount)
      .values({ ...connection, userId, discordUserId, publishedAt: DateTime.toEpochMillis(now) });

const writeRows =
  (owner: TokenOwner) =>
  (connections: readonly PublicConnection[]) =>
  (now: DateTime.Utc): Effect.Effect<void, never, Database> =>
    atomic((db) => [
      db.delete(linkedAccount).where(eq(linkedAccount.userId, owner.userId)),
      ...pipe(connections, Array.map(insertOf(db, owner, now))),
    ]).pipe(Effect.asVoid);

const replaceRows =
  (owner: TokenOwner) =>
  (connections: readonly PublicConnection[]): Effect.Effect<void, never, Database> =>
    DateTime.now.pipe(Effect.flatMap(writeRows(owner)(connections)));

const keepSelected =
  (selected: readonly ConnectionKey[]) =>
  (connections: readonly PublicConnection[]): readonly PublicConnection[] =>
    pipe(connections, Array.filter(isAmong(selected)));

const logPublished = (count: number): Effect.Effect<void> =>
  Effect.logInfo("Linked accounts published").pipe(Effect.annotateLogs({ count }));

const publishWith =
  ({ owner, selected }: PublishInput) =>
  (accessToken: string): Effect.Effect<PublishResult, never, Database> =>
    listPublicConnections(accessToken).pipe(
      Effect.map(keepSelected(selected)),
      Effect.tap(replaceRows(owner)),
      Effect.tap(() => discardToken(owner)(accessToken)),
      Effect.tap((rows) => logPublished(rows.length)),
      Effect.map((rows): PublishResult => ({ status: "published", count: rows.length })),
      Effect.catchTag("DiscordRequestError", () =>
        Effect.succeed<PublishResult>({ status: "expired" }),
      ),
    );

const publishOrExpire = (
  input: PublishInput,
): ((token: Option.Option<string>) => Effect.Effect<PublishResult, never, Database>) =>
  Option.match({
    onNone: () => Effect.succeed<PublishResult>({ status: "expired" }),
    onSome: publishWith(input),
  });

export const publishLinkedAccounts = (
  input: PublishInput,
): Effect.Effect<PublishResult, never, Database> =>
  connectionsTokenOf(input.owner).pipe(
    Effect.flatMap(publishOrExpire(input)),
    Effect.withSpan("publishLinkedAccounts"),
  );

const discardOrForget = (
  owner: TokenOwner,
): ((token: Option.Option<string>) => Effect.Effect<void, never, Database>) =>
  Option.match({ onNone: () => forgetConnectionsToken(owner), onSome: discardToken(owner) });

export const discardLinkedAccountsDraft = (
  owner: TokenOwner,
): Effect.Effect<void, never, Database> =>
  connectionsTokenOf(owner).pipe(
    Effect.flatMap(discardOrForget(owner)),
    Effect.withSpan("discardLinkedAccountsDraft"),
  );

export const withdrawLinkedAccounts = (owner: TokenOwner): Effect.Effect<void, never, Database> =>
  replaceRows(owner)([]).pipe(
    Effect.andThen(discardLinkedAccountsDraft(owner)),
    Effect.andThen(Effect.logInfo("Linked accounts withdrawn")),
    Effect.withSpan("withdrawLinkedAccounts"),
  );
