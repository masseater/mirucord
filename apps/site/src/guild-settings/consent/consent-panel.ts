import { Button, Cluster } from "@r_masseater/plover/ui";
import { Option } from "effect";

import { answerLines } from "#/action/index.ts";
import type { GuildSettings } from "#/contract/index.ts";
import type { Drawn } from "#/dashboard-api/index.ts";
import { messages } from "#/guild-settings/messages.ts";
import { Panel } from "#/ui/index.ts";
import type { Html } from "#/ui/index.ts";

import { ANSWERS, ConsentMessage } from "./consent-answer.ts";
import type { ConsentMsg } from "./consent-answer.ts";
import { noticePicker } from "./notice-picker.ts";
import { readableList } from "./readable-list.ts";

const { text } = messages;

/** @hime5 site.guild-settings.consent-panel.consent-state */
type ConsentState = Readonly<{
  settings: GuildSettings;
  picked: Option.Option<string>;
  status: Option.Option<string>;
  running: boolean;
}>;

/** @stability experimental */
export const consentPanel = (
  html: Html.H<ConsentMsg>,
  { settings, picked, status, running }: ConsentState,
): Drawn<ConsentMsg> => {
  const submit = Button(html, {
    props: { disabled: running || Option.isNone(picked) },
    onPress: ConsentMessage.Submitted(),
  }).children(text("consent"));
  return Panel(html, text("readable"), [
    ...readableList(html, settings),
    ...noticePicker(html, settings, picked),
    Cluster(html.div).children(submit),
    ...answerLines(html, ANSWERS, status),
  ]);
};
