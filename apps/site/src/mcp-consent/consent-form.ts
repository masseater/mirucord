import { verbatim } from "@r_masseater/plover";
import { Button, Cluster, Heading, Stack, Surface } from "@r_masseater/plover/ui";
import { Array as Arr, Option, Schema } from "effect";
import { Command } from "effect/ui";
import { Html } from "effect/ui/html";

import { IconLine, MascotTip } from "#/ui/index.ts";

import { AnswerConsent, ConsentMessage, FindClientName } from "./consent-message.ts";
import { messages } from "./messages.ts";

const { text } = messages;

/** @stability experimental */
export const ConsentForm = Html.component({
  name: "ConsentForm",
  props: Schema.Struct({ clientId: Schema.String }),
  model: Schema.Struct({
    name: Schema.Option(Schema.String),
    status: Schema.Literals(["idle", "answered", "failed"]),
  }),
  message: ConsentMessage,
  restore: false,
}).make({
  init: (step) =>
    step
      .set({ name: Option.none(), status: "idle" })
      .run(FindClientName.make({ clientId: step.props.clientId }).pipe(Command.skipOnServer)),
  update: {
    FoundName: (step, { name }) => step.evolve({ name }),
    Allowed: (step) => step.evolve({ status: "idle" }).run(AnswerConsent.make({ accept: true })),
    Denied: (step) => step.evolve({ status: "idle" }).run(AnswerConsent.make({ accept: false })),
    Answered: (step) => step.evolve({ status: "answered" }),
    Failed: (step) => step.evolve({ status: "failed" }),
  },
  view: (html, { name, status }) => {
    const props = { disabled: html.isRunning(AnswerConsent) || status === "answered" };
    const title = Option.getOrElse(name, () => html.props.clientId);
    const failure = IconLine(html, { icon: "alert", text: text("failed") });
    const alert = html.div.attr("role", "alert").children(failure);
    const allow = Button(html, { props, onPress: ConsentMessage.Allowed() });
    const deny = Button(html, { variant: "outline", props, onPress: ConsentMessage.Denied() });
    const answers = Cluster(html.div, { gap: "md" }).children(
      allow.children(text("allow")),
      deny.children(text("deny")),
    );
    const scope = IconLine(html, { icon: "visible", text: text("scope") });
    return Stack(html.div, { gap: "lg" }).children(
      Heading(html, { level: 1 }).attr("translate", "no").children(verbatim(title)),
      MascotTip(html, text("tip")),
      Surface(html.section, { padding: "lg", gap: "md" }).children(
        scope,
        answers,
        ...Arr.filter([alert], () => status === "failed"),
      ),
    );
  },
});
