import { Stack } from "@r_masseater/plover/ui";
import { Option } from "effect";
import type { Schema } from "effect";
import type { Command } from "effect/ui";
import { Html } from "effect/ui/html";

import type { Label } from "#/ui/index.ts";

import { ActionMessage, ActionModel, idleAction, runningAction } from "./action-message.ts";
import type { ActionComponent, ActionMsg, ActionProps } from "./action-message.ts";
import { answerLines } from "./feedback.ts";
import type { Answers } from "./feedback.ts";
import { pressButton } from "./press-button.ts";

type ActionOptions<Props extends ActionProps, Needs> = Readonly<{
  props: Schema.Codec<Props, unknown>;
  label: () => Label;
  answers: Answers;
  command: (props: Props) => Command.Command<ActionMsg, Needs>;
}>;

/** @stability experimental */
export const actionButton = <const Name extends string, Props extends ActionProps, Needs>(
  name: Name,
  { props, label, answers, command }: ActionOptions<Props, Needs>,
): ActionComponent<Name, Props, Needs> =>
  Html.component({ name, props, model: ActionModel, message: ActionMessage }).make({
    init: idleAction,
    update: {
      Pressed: (step) => step.set(runningAction()).run(command(step.props)),
      Cancelled: (step) => step.model,
      Confirmed: (step) => step.model,
      Answered: (step, { status }) => step.evolve({ running: false, status: Option.some(status) }),
    },
    view: (html, { running, status }) => {
      const { name: about } = html.props;
      return Stack(html.div, { gap: "sm", align: "start" }).children(
        pressButton(html, { label: label(), name: about, disabled: running }),
        ...answerLines(html, answers, status),
      );
    },
  });
