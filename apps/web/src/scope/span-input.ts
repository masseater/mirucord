import { DateTime, Option, Schema } from "effect";

import {
  Cursor,
  DeprecatedOffset,
  FIRST_OFFSET,
  Ids,
  MemberLimit,
  memberLimitOf,
  offsetOfCursor,
} from "#/mcp";

/** @hime5 web.shared.scope.model.span-input.span-filter */
export const SpanFilter = {
  serverId: Schema.String,
  userIds: Schema.optionalKey(Ids),
  channelIds: Schema.optionalKey(Ids),
  since: Schema.optionalKey(Schema.DateTimeUtcFromString.annotate({ description: "ISO 8601" })),
  until: Schema.optionalKey(Schema.DateTimeUtcFromString.annotate({ description: "ISO 8601" })),
  limit: Schema.optionalKey(MemberLimit),
  cursor: Cursor,
  offset: DeprecatedOffset,
};

/** @hime5 web.shared.scope.model.span-input.span-input-schema */
const SpanInputSchema = Schema.Struct(SpanFilter);

export type SpanInput = Pick<
  typeof SpanInputSchema.Type,
  "userIds" | "since" | "until" | "limit" | "offset" | "cursor"
>;

/** @hime5 web.shared.scope.model.span-input.span-lookup */
export type SpanLookup = Readonly<{
  userIds: readonly string[] | null;
  since: number | null;
  until: number | null;
  limit: number;
  offset: number;
}>;

const millisOf = (at: DateTime.Utc | undefined): Option.Option<number> =>
  Option.fromUndefinedOr(at).pipe(Option.map(DateTime.toEpochMillis));

const offsetOf = (input: SpanInput): number =>
  Option.fromUndefinedOr(input.cursor).pipe(
    Option.flatMap(offsetOfCursor),
    Option.orElse(() => Option.fromUndefinedOr(input.offset)),
    Option.getOrElse(() => FIRST_OFFSET),
  );

export const spanLookupOf = (input: SpanInput): SpanLookup => ({
  userIds: Option.getOrNull(Option.fromUndefinedOr(input.userIds)),
  since: Option.getOrNull(millisOf(input.since)),
  until: Option.getOrNull(millisOf(input.until)),
  limit: memberLimitOf(input.limit),
  offset: offsetOf(input),
});
