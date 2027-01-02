import { Button, VisuallyHidden } from "@r_masseater/plover/ui";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import type { Label } from "#/ui/index.ts";

import { ActionMessage } from "./action-message.ts";
import type { ActionMsg } from "./action-message.ts";
import { messages } from "./messages.ts";

/** @hime5 site.action.press-button.press-options */
type PressOptions = Readonly<{ label: Label; name: string; disabled: boolean }>;

/** @stability experimental */
export const pressButton = (
  html: Html.H<ActionMsg>,
  { label, name, disabled }: PressOptions,
): View.Content<ActionMsg> => {
  const about = VisuallyHidden(html.span).children(messages.text("about", { name }));
  return Button(html, {
    variant: "outline",
    size: "sm",
    props: { disabled },
    onPress: ActionMessage.Pressed(),
  }).children(label, about);
};
