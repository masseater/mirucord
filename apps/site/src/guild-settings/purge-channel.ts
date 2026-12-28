import { Schema } from "effect";

import {
  answered,
  confirmedAction,
  FAILED,
  failure,
  FORBIDDEN,
  SIGNED_OUT,
  success,
} from "#/action/index.ts";
import { PurgeChannel } from "#/dashboard-api/index.ts";

import { messages } from "./messages.ts";

const { text } = messages;

/** @stability experimental */
export const PurgeNow = confirmedAction("PurgeNow", {
  props: Schema.Struct({
    guildId: Schema.String,
    channelId: Schema.String,
    name: Schema.String,
  }),
  label: () => text("purge"),
  description: () => text("irreversible"),
  confirm: () => text("purge"),
  answers: {
    notPaused: success(() => text("notPaused")),
    forbidden: FORBIDDEN,
    signedOut: SIGNED_OUT,
    [FAILED]: failure(() => text("purgeFailed")),
  },
  command: ({ guildId, channelId }, confirmation) =>
    PurgeChannel.make({ guildId, channelId, confirmation }).pipe(answered),
});
