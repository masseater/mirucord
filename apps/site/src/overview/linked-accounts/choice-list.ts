import { Button, Cluster, List } from "@r_masseater/plover/ui";
import { Array as Arr, pipe } from "effect";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import type { LinkedChoice } from "#/contract/index.ts";
import { IconLine, PickToggle } from "#/ui/index.ts";
import type { Label } from "#/ui/index.ts";

import { ChooserMessage } from "./chooser-message.ts";
import type { ChooserMsg } from "./chooser-message.ts";
import { connectionKeyOf } from "./linked-account-draft.ts";
import { LinkedAccountLine } from "./linked-account-line.ts";
import { messages } from "./messages.ts";

const { text } = messages;

const rowOf =
  (html: Html.H<ChooserMsg>, selected: readonly string[]) =>
  (choice: LinkedChoice): View.Content<ChooserMsg> => {
    const key = connectionKeyOf(choice);
    const pressed = pipe(selected, Arr.contains(key));
    const label = LinkedAccountLine(html, choice);
    const onToggle = ChooserMessage.Toggled({ key });
    return html.li.key(key).children(PickToggle(html, { pressed, onToggle, label }));
  };

const promptOf = (choices: readonly LinkedChoice[]): Label =>
  Arr.match(choices, { onEmpty: () => text("none"), onNonEmpty: () => text("pick") });

/** @stability experimental */
export const choiceList = (
  html: Html.H<ChooserMsg>,
  choices: readonly LinkedChoice[],
  selected: readonly string[],
): readonly View.Content<ChooserMsg>[] => {
  const rows = pipe(choices, Arr.map(rowOf(html, selected)));
  return [
    IconLine(html, { icon: "visible", text: promptOf(choices), quiet: true }),
    List(html.ul, { gap: "sm" }).children(...rows),
  ];
};

/** @stability experimental */
export const chooserButtons = (
  html: Html.H<ChooserMsg>,
  disabled: boolean,
): View.Content<ChooserMsg> => {
  const props = { disabled };
  const publish = Button(html, { size: "sm", props, onPress: ChooserMessage.Published() });
  const discard = Button(html, {
    size: "sm",
    variant: "outline",
    props,
    onPress: ChooserMessage.Discarded(),
  });
  return Cluster(html.div, { gap: "sm" }).children(
    publish.children(text("publish")),
    discard.children(text("discard")),
  );
};
