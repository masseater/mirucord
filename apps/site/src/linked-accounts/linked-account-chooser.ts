import { Stack } from "@r_masseater/plover/ui";
import { dashboardSchemas } from "@repo/dashboard-util-contract";
import { Option, Schema } from "effect";
import { Html } from "effect/ui/html";

import { answerLines, FAILED, failure, SIGNED_OUT } from "#/action/index.ts";
import { DiscardLinkedAccounts, PublishLinkedAccounts } from "#/dashboard-api/index.ts";

import { chooserButtons, choiceList } from "./choice-list.ts";
import { answered, ChooserMessage } from "./chooser-message.ts";
import { chosenConnections, publishedKeysOf, toggledKeys } from "./linked-account-draft.ts";
import { messages } from "./messages.ts";

const { LinkedChoice } = dashboardSchemas();

/** @hime5 site.linked-accounts.linked-account-chooser.answers */
const ANSWERS = { signedOut: SIGNED_OUT, [FAILED]: failure(() => messages.text("saveFailed")) };

/** @stability experimental */
export const LinkedAccountChooser = Html.component({
  name: "LinkedAccountChooser",
  props: Schema.Struct({ choices: Schema.Array(LinkedChoice) }),
  model: Schema.Struct({
    selected: Schema.Array(Schema.String),
    status: Schema.Option(Schema.String),
  }),
  message: ChooserMessage,
}).make({
  init: ({ props }) => ({ selected: publishedKeysOf(props.choices), status: Option.none() }),
  update: {
    Toggled: (step, { key }) => step.evolve({ selected: toggledKeys(key) }),
    Published: (step) => {
      const selected = chosenConnections(step.props.choices)(step.model.selected);
      const publish = PublishLinkedAccounts.make({ selected }).pipe(answered);
      return step.evolve({ status: Option.none() }).run(publish);
    },
    Discarded: (step) => {
      const discard = DiscardLinkedAccounts.make({}).pipe(answered);
      return step.evolve({ status: Option.none() }).run(discard);
    },
    Answered: (step, { status }) => step.evolve({ status: Option.some(status) }),
  },
  view: (html, { selected, status }) => {
    const running = html.isRunning(PublishLinkedAccounts) || html.isRunning(DiscardLinkedAccounts);
    return Stack(html.div, { gap: "md", align: "start" }).children(
      ...choiceList(html, html.props.choices, selected),
      chooserButtons(html, running),
      ...answerLines(html, ANSWERS, status),
    );
  },
});
