import { confirmationSchema } from "@r_masseater/plover";
import { Option, Schema } from "effect";
import type { Component } from "effect/ui";
import { Command, UiSchema } from "effect/ui";
import type { Html } from "effect/ui/html";

import { FAILED } from "./feedback.ts";

/**
 * @hime5 site.action.action-message.action-message
 * @stability experimental
 */
export const ActionMessage = UiSchema.TaggedEnum({
  Pressed: {},
  Cancelled: {},
  Confirmed: { confirmation: confirmationSchema() },
  Answered: { status: Schema.String },
});

/** @stability experimental */
export type ActionMsg = typeof ActionMessage.Type;

/**
 * @hime5 site.action.action-message.action-model
 * @stability experimental
 */
export const ActionModel = Schema.Struct({
  asking: Schema.Boolean,
  running: Schema.Boolean,
  status: Schema.Option(Schema.String),
});

type ActionState = typeof ActionModel.Type;

/**
 * @stability experimental
 * @hime5 site.action.action-message.action-props
 */
export type ActionProps = Readonly<{ name: string }>;

/** @stability experimental */
export type ActionComponent<Name extends string, Props, Needs> = Component.Component<
  Name,
  Props,
  ActionState,
  ActionMsg,
  never,
  Needs,
  Html.Elements
>;

/** @stability experimental */
export const idleAction = (): ActionState => ({
  asking: false,
  running: false,
  status: Option.none(),
});

/** @stability experimental */
export const runningAction = (): ActionState => ({
  asking: false,
  running: true,
  status: Option.none(),
});

/**
 * @hime5 site.action.action-message.answered
 * @stability experimental
 */
export const answered = Command.match({
  onSuccess: ({ status }: Readonly<{ status: string }>) => ActionMessage.Answered({ status }),
  onFailure: () => ActionMessage.Answered({ status: FAILED }),
});
