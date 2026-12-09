import { env } from "cloudflare:workers";
import { DiscordConfig, DiscordREST, DiscordRESTMemoryLive } from "dfx";
import type { DiscordRestService } from "dfx/DiscordREST";
import { Context, Effect, Layer, Option, Redacted, Schema, Scope } from "effect";
import { FetchHttpClient } from "effect/http";
import type { ReadonlyDeep } from "type-fest";

const taggedError = Schema.TaggedError;

export class DiscordRequestError extends taggedError<
  DiscordRequestError,
  { readonly brand: unique symbol }
>()("DiscordRequestError", {
  status: Schema.Option(Schema.Finite),
  cause: Schema.Unknown,
}) {}

/** @hime5 web.shared.discord.client-server.discord-failure */
export type DiscordFailure = Readonly<{ response?: Readonly<{ status: number }> | undefined }>;

/** @hime5 web.shared.discord.client-server.bot-config */
const BotConfig = DiscordConfig.layer({ token: Redacted.make(env.DISCORD_BOT_TOKEN) });

/** @hime5 web.shared.discord.client-server.discord-live */
const DiscordLive = DiscordRESTMemoryLive.pipe(Layer.provide([BotConfig, FetchHttpClient.layer]));

/** @hime5 web.shared.discord.client-server.discord-memo */
const discordMemo = Layer.makeMemoMapUnsafe();

/** @hime5 web.shared.discord.client-server.discord-scope */
const discordScope = Scope.makeUnsafe();

/** @hime5 web.shared.discord.client-server.discord-rest */
const discordRest = Layer.buildWithMemoMap(DiscordLive, discordMemo, discordScope).pipe(
  Effect.map((context) => Context.get(context, DiscordREST)),
);

export const requestErrorOf = (cause: DiscordFailure): DiscordRequestError =>
  DiscordRequestError.make({
    status: Option.fromUndefinedOr(cause.response).pipe(Option.map(({ status }) => status)),
    cause,
  });

export const withDiscord = <Found>(
  request: (rest: ReadonlyDeep<DiscordRestService>) => Effect.Effect<Found, DiscordFailure>,
): Effect.Effect<Found, DiscordRequestError> =>
  discordRest.pipe(Effect.flatMap(request), Effect.mapError(requestErrorOf));

export const decodeBody =
  <Body extends Schema.Top>(schema: Body) =>
  (raw: Body["Encoded"]): Effect.Effect<Body["Type"], never, Body["DecodingServices"]> =>
    Effect.orDie(Schema.decodeEffect(schema)(raw));
