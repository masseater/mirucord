import { Schema } from "effect";

import {
  answered,
  confirmedAction,
  FAILED,
  failure,
  FORBIDDEN,
  SIGNED_OUT,
} from "#/action/index.ts";
import { RevokeConsent } from "#/dashboard-api/index.ts";

import { messages } from "./messages.ts";

const { text } = messages;

/** @stability experimental */
export const RevokeNow = confirmedAction("RevokeNow", {
  props: Schema.Struct({ guildId: Schema.String, name: Schema.String }),
  label: () => text("revoke"),
  description: () => text("irreversible"),
  confirm: () => text("revokeConfirm"),
  answers: {
    forbidden: FORBIDDEN,
    signedOut: SIGNED_OUT,
    [FAILED]: failure(() => text("revokeFailed")),
  },
  command: ({ guildId }, confirmation) =>
    RevokeConsent.make({ guildId, confirmation }).pipe(answered),
});
