import { Schema } from "effect";

import { answered, confirmedAction, FAILED, failure, SIGNED_OUT, success } from "#/action/index.ts";
import { EraseMessages } from "#/dashboard-api/index.ts";

import { messages } from "./messages.ts";

const { text } = messages;

/** @stability experimental */
export const EraseOwnMessages = confirmedAction("EraseOwnMessages", {
  props: Schema.Struct({ guildId: Schema.String, name: Schema.String }),
  label: () => text("erase"),
  description: () => text("eraseDetail"),
  confirm: () => text("eraseConfirm"),
  answers: {
    erased: success(() => text("erased")),
    notFound: failure(() => text("guildMissing")),
    signedOut: SIGNED_OUT,
    [FAILED]: failure(() => text("removeFailed")),
  },
  command: ({ guildId }, confirmation) =>
    EraseMessages.make({ guildId, confirmation }).pipe(answered),
});
