import { Schema } from "effect";

/** @hime5 dashboard-contract.invite.invite */
export const InviteSchema = Schema.Union([
  Schema.Struct({ status: Schema.Literal("open"), url: Schema.String }),
  Schema.Struct({ status: Schema.Literal("full") }),
]);
