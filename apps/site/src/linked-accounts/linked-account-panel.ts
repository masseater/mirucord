import { shown } from "@r_masseater/plover";
import { Text } from "@r_masseater/plover/ui";
import { Match, Schema } from "effect";
import { Html } from "effect/ui/html";

import type { LinkedAccounts } from "#/contract/index.ts";
import { ReadLinkedAccounts } from "#/dashboard-api/index.ts";
import type { Drawn } from "#/dashboard-api/index.ts";
import { Panel } from "#/ui/index.ts";
import type { Drawing } from "#/ui/index.ts";

import { LinkedAccountChooser } from "./linked-account-chooser.ts";
import { messages } from "./messages.ts";
import { publishedAccounts } from "./published-accounts.ts";

const { text } = messages;

const bodyOf = (html: Drawing<never>, linked: LinkedAccounts): Drawn<never> =>
  Match.value(linked).pipe(
    Match.discriminatorsExhaustive("status")({
      signedOut: (): Drawn<never> => html.span,
      idle: ({ published }) => publishedAccounts(html, published),
      choosing: ({ choices }) => LinkedAccountChooser(html, { props: { choices } }),
    }),
  );

/** @stability experimental */
export const LinkedAccountPanel = Html.component({
  name: "LinkedAccountPanel",
  model: Schema.Struct({}),
  message: Schema.Never,
  queries: { linked: { query: ReadLinkedAccounts, args: () => ({}) } },
}).make({
  init: () => ({}),
  update: (step) => step.model,
  view: (html) => {
    const intro: Drawn<never> = Text(html.p, { size: "sm", quiet: true }).children(text("intro"));
    const body: Drawn<never> = shown(html, html.queries.linked, (linked) =>
      html.div.children(bodyOf(html, linked)),
    );
    return Panel(html, text("title"), [intro, body]);
  },
});
