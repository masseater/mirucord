import type { confirmationSchema } from "@r_masseater/plover";
import { ConfirmDialog, Stack } from "@r_masseater/plover/ui";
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

type Confirmation = ReturnType<typeof confirmationSchema>["Type"];

type ConfirmedOptions<Props extends ActionProps, Needs> = Readonly<{
  props: Schema.Codec<Props, unknown>;
  label: () => Label;
  description: () => Label;
  confirm: () => Label;
  answers: Answers;
  command: (props: Props, confirmation: Confirmation) => Command.Command<ActionMsg, Needs>;
}>;

/** @stability experimental */
export const confirmedAction = <const Name extends string, Props extends ActionProps, Needs>(
  name: Name,
  { props, label, description, confirm, answers, command }: ConfirmedOptions<Props, Needs>,
): ActionComponent<Name, Props, Needs> =>
  Html.component({ name, props, model: ActionModel, message: ActionMessage }).make({
    init: idleAction,
    update: {
      Pressed: (step) => step.evolve({ asking: true, status: Option.none() }),
      Cancelled: (step) => step.evolve({ asking: false }),
      Confirmed: (step, { confirmation }) =>
        step.set(runningAction()).run(command(step.props, confirmation)),
      Answered: (step, { status }) => step.evolve({ running: false, status: Option.some(status) }),
    },
    view: (html, { asking, running, status }) => {
      const { name: about } = html.props;
      const pressed = Stack(html.div, { gap: "sm", align: "start" }).children(
        pressButton(html, { label: label(), name: about, disabled: running }),
        ...answerLines(html, answers, status),
      );
      const dialog = ConfirmDialog(html, {
        open: asking,
        title: label(),
        description: description(),
        confirm: confirm(),
        onConfirm: (confirmation) => ActionMessage.Confirmed({ confirmation }),
        onCancel: ActionMessage.Cancelled(),
      });
      return html.div.children(pressed, dialog);
    },
  });
