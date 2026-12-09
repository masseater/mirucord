import { Array, Option, pipe, Record } from "effect";

import type { GuildScope } from "#/shared/scope/api/scope.server";
import { spanLookupOf } from "#/shared/scope/model/span-input";
import type { SpanInput, SpanLookup } from "#/shared/scope/model/span-input";

/** @hime5 web.shared.scope.api.span-scope-server.span-request */
export type SpanRequest = Readonly<{
  scope: GuildScope;
  input: SpanInput & Readonly<{ channelIds?: readonly string[] }>;
}>;

/** @hime5 web.shared.scope.api.span-scope-server.span-scope */
export type SpanScope = Readonly<{
  names: Record.ReadonlyRecord<string, string>;
  lookup: SpanLookup & Readonly<{ channelIds: readonly string[] }>;
}>;

const channelNamesOf = (scope: GuildScope): Record.ReadonlyRecord<string, string> =>
  Record.fromEntries(
    pipe(
      scope.guild.channels,
      Array.map(({ id, name }) => [id, name] as const),
    ),
  );

export const spanScopeOf = ({ scope, input }: SpanRequest): SpanScope => ({
  names: channelNamesOf(scope),
  lookup: {
    ...spanLookupOf(input),
    channelIds: Option.match(Option.fromUndefinedOr(input.channelIds), {
      onNone: () => scope.visible,
      onSome: (wanted) => Array.intersection(scope.visible, wanted),
    }),
  },
});
