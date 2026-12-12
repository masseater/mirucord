import type { CallToolResult } from "@modelcontextprotocol/server";
import { Effect, Option, Schema, pipe } from "effect";

import type { Database } from "#/db/index.server";
import { MessageOutput } from "#/guild-message/index.server";
import { errorResult, Limit, limitOf, structuredResult, toolRegistration } from "#/mcp";
import { IngestOutput, PendingChannelOutput } from "#/scope";
import { ingestById, notFullyIngested, withChannel, withScope } from "#/scope/index.server";
import type { GuildScope } from "#/scope/index.server";

import { readAuthorMessages, readMessages } from "./stored-messages.server.ts";

/** @hime5 web.features.read-messages.api.read-messages-server.read-messages-input */
const ReadMessagesInput = Schema.Struct({
  serverId: Schema.String,
  channelId: Schema.optionalKey(
    Schema.String.annotate({ description: "With authorId, this channel and its threads" }),
  ),
  authorId: Schema.optionalKey(
    Schema.String.annotate({
      description: "Messages by this person in every channel you can read",
    }),
  ),
  before: Schema.optionalKey(
    Schema.String.annotate({ description: "The oldest returned id, to read further back" }),
  ),
  limit: Limit,
});

/** @hime5 web.features.read-messages.api.read-messages-server.read-messages-output */
const ReadMessagesOutput = Schema.Struct({
  ingest: Schema.optionalKey(IngestOutput),
  notFullyIngested: PendingChannelOutput.pipe(Schema.Array, Schema.optionalKey),
  messages: Schema.Array(MessageOutput),
});

/** @hime5 web.features.read-messages.api.read-messages-server.read-messages-tool */
const READ_MESSAGES_TOOL = {
  name: "read_messages",
  title: "Read messages",
  description: "Read the latest messages of a channel or of one person, newest first.",
  outputSchema: ReadMessagesOutput.pipe(Schema.toStandardSchemaV1, Schema.toStandardJSONSchemaV1),
  inputSchema: ReadMessagesInput.pipe(Schema.toStandardSchemaV1, Schema.toStandardJSONSchemaV1),
};

/** @hime5 web.features.read-messages.api.read-messages-server.needs-channel-or-author */
const NEEDS_CHANNEL_OR_AUTHOR = "Pass channelId, authorId or both";

type Output = typeof ReadMessagesOutput.Type;

/** @hime5 web.features.read-messages.api.read-messages-server.reading */
type Reading = Readonly<{
  channelId: Option.Option<string>;
  read: (channelIds: readonly string[]) => Effect.Effect<Output["messages"], never, Database>;
  progress: (channelIds: readonly string[]) => Omit<Output, "messages">;
}>;

/** @hime5 web.features.read-messages.api.read-messages-server.request */
type Request = Readonly<{
  authorId: Option.Option<string>;
  channelId: Option.Option<string>;
  before: Option.Option<string>;
  limit: number;
}>;

const readWithin = (
  scope: GuildScope,
  { channelId, read, progress }: Reading,
): Effect.Effect<CallToolResult, never, Database> =>
  withChannel({ scope, channelId })((channelIds) =>
    read(channelIds).pipe(
      Effect.flatMap((messages) =>
        structuredResult({ ...progress(channelIds), messages } satisfies Output),
      ),
    ),
  );

const authorReading = (scope: GuildScope, request: Request, authorId: string): Reading => ({
  channelId: request.channelId,
  read: (channelIds) => readAuthorMessages({ scope, ...request, authorId, channelIds }),
  progress: (channelIds) => ({ notFullyIngested: notFullyIngested({ scope, channelIds }) }),
});

const channelReading = (scope: GuildScope, request: Request, channelId: string): Reading => ({
  channelId: Option.some(channelId),
  read: () => readMessages({ scope, ...request, channelId }),
  progress: () => ({ ingest: ingestById({ scope, channelId }) }),
});

const readingOf = (scope: GuildScope, request: Request): Option.Option<Reading> =>
  Option.match(request.authorId, {
    onSome: (authorId) => Option.some(authorReading(scope, request, authorId)),
    onNone: () =>
      pipe(
        request.channelId,
        Option.map((id) => channelReading(scope, request, id)),
      ),
  });

const readTool =
  (discordUserId: string) =>
  ({
    serverId,
    channelId,
    authorId,
    before,
    limit,
  }: typeof ReadMessagesInput.Type): Promise<CallToolResult> =>
    withScope({ guildId: serverId, discordUserId })((scope) =>
      Option.match(
        readingOf(scope, {
          authorId: Option.fromUndefinedOr(authorId),
          channelId: Option.fromUndefinedOr(channelId),
          before: Option.fromUndefinedOr(before),
          limit: limitOf(limit),
        }),
        {
          onSome: (reading) => readWithin(scope, reading),
          onNone: () => Effect.succeed(errorResult(NEEDS_CHANNEL_OR_AUTHOR)),
        },
      ),
    );

export const registerReadMessages = toolRegistration({ ...READ_MESSAGES_TOOL, handler: readTool });
