import { Button, Stack } from "@r_masseater/plover/ui";
import { Array as Arr, Effect, Schema } from "effect";
import type { Component } from "effect/ui";
import { Command, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { IconLine } from "#/ui/index.ts";
import type { AttemptFailed, Label } from "#/ui/index.ts";

/** @hime5 site.auth.leaving-button.leaving-message */
const LeavingMessage = UiSchema.TaggedEnum({ Clicked: {}, Left: {}, Failed: {} });

/** @hime5 site.auth.leaving-button.leaving-model */
const LeavingModel = Schema.Struct({ status: Schema.Literals(["idle", "left", "failed"]) });

/** @hime5 site.auth.leaving-button.leaving-props */
const LeavingProps = Schema.Struct({ to: Schema.optional(Schema.String) });

/** @hime5 site.auth.leaving-button.leaving */
type Leaving = Readonly<{
  label: () => Label;
  failed: () => Label;
  variant: "solid" | "outline";
  leave: (to: string | undefined) => Effect.Effect<unknown, AttemptFailed>;
}>;

/** @stability experimental */
export type LeavingButton<Name extends string> = Component.Component<
  Name,
  typeof LeavingProps.Type,
  typeof LeavingModel.Type,
  typeof LeavingMessage.Type,
  never,
  never,
  Html.Elements
>;

/** @stability experimental */
export const leavingButton = <const Name extends string>(
  name: Name,
  { label, failed, variant, leave }: Leaving,
): LeavingButton<Name> => {
  const Leave = Command.make("auth/Leave", { args: LeavingProps.fields }, ({ to }) =>
    leave(to).pipe(
      Effect.match({
        onSuccess: () => LeavingMessage.Left(),
        onFailure: () => LeavingMessage.Failed(),
      }),
    ),
  );
  return Html.component({
    name,
    props: LeavingProps,
    model: LeavingModel,
    message: LeavingMessage,
    restore: false,
  }).make({
    init: () => ({ status: "idle" }),
    update: {
      Clicked: (step) => step.set({ status: "idle" }).run(Leave.make({ to: step.props.to })),
      Left: (step) => step.set({ status: "left" }),
      Failed: (step) => step.set({ status: "failed" }),
    },
    view: (html, { status }) => {
      const disabled = html.isRunning(Leave) || status === "left";
      const onPress = LeavingMessage.Clicked();
      const button = Button(html, { variant, props: { disabled }, onPress }).children(label());
      const failure = IconLine(html, { icon: "alert", text: failed() });
      const alert = html.div.attr("role", "alert").children(failure);
      return Stack(html.div, { gap: "sm", align: "start" }).children(
        button,
        ...Arr.filter([alert], () => status === "failed"),
      );
    },
  });
};
