import { Button, VisuallyHidden } from "@r_masseater/plover/ui";

import type { Drawing, Label, Shown } from "#/ui/index.ts";

import { ActionMessage } from "./action-message.ts";
import type { ActionMsg } from "./action-message.ts";
import { messages } from "./messages.ts";

/** @hime5 site.action.press-button.press-options */
type PressOptions = Readonly<{ label: Label; name: string; disabled: boolean }>;

/** @stability experimental */
export const pressButton = (
  html: Drawing<ActionMsg>,
  { label, name, disabled }: PressOptions,
): Shown<ActionMsg> => {
  const about = VisuallyHidden(html.span).children(messages.text("about", { name }));
  return Button(html, {
    variant: "outline",
    size: "sm",
    props: { disabled },
    onPress: ActionMessage.Pressed(),
  }).children(label, about);
};
