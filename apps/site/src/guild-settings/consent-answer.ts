import { Schema } from "effect";
import { Command, UiSchema } from "effect/ui";

import { FAILED, failure, FORBIDDEN, outdated, SIGNED_OUT } from "#/action/index.ts";

import { messages } from "./messages.ts";

const { text } = messages;

/**
 * @hime5 site.guild-settings.consent-answer.consent-message
 * @stability experimental
 */
export const ConsentMessage = UiSchema.TaggedEnum({
  Picked: { channelId: Schema.String },
  Submitted: {},
  Answered: { status: Schema.String },
});

/** @stability experimental */
export type ConsentMsg = typeof ConsentMessage.Type;

/**
 * @hime5 site.guild-settings.consent-answer.answers
 * @stability experimental
 */
export const ANSWERS = {
  forbidden: FORBIDDEN,
  invalid: outdated(() => text("invalidNotice")),
  withdrawing: failure(() => text("stillWithdrawing")),
  noticeForbidden: failure(() => text("noticeForbidden")),
  noticeMissing: outdated(() => text("noticeMissing")),
  noticeFailed: failure(() => text("noticeFailed")),
  signedOut: SIGNED_OUT,
  [FAILED]: failure(() => text("consentFailed")),
};

/** @hime5 site.guild-settings.consent-answer.saved */
export const SAVED = "saved";

/**
 * @hime5 site.guild-settings.consent-answer.answered
 * @stability experimental
 */
export const answered = Command.match({
  onSuccess: ({ status }: Readonly<{ status: string }>) => ConsentMessage.Answered({ status }),
  onFailure: () => ConsentMessage.Answered({ status: FAILED }),
});
