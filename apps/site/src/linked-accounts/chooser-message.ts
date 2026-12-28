import { Schema } from "effect";
import { Command, UiSchema } from "effect/ui";

import { FAILED } from "#/action/index.ts";

/**
 * @hime5 site.linked-accounts.chooser-message.chooser-message
 * @stability experimental
 */
export const ChooserMessage = UiSchema.TaggedEnum({
  Toggled: { key: Schema.String },
  Published: {},
  Discarded: {},
  Answered: { status: Schema.String },
});

/** @stability experimental */
export type ChooserMsg = typeof ChooserMessage.Type;

/**
 * @hime5 site.linked-accounts.chooser-message.answered
 * @stability experimental
 */
export const answered = Command.match({
  onSuccess: ({ status }: Readonly<{ status: string }>) => ChooserMessage.Answered({ status }),
  onFailure: () => ChooserMessage.Answered({ status: FAILED }),
});
