import { defineMessages, verbatim } from "@r_masseater/plover";
import { Button, Cluster, Code, VisuallyHidden } from "@r_masseater/plover/ui";
import { Array as Arr, Effect, Schema } from "effect";
import { Command, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { attempt } from "./attempt.ts";

/** @hime5 site.ui.copy-block.messages */
const messages = defineMessages({
  locales: ["ja"],
  defaultLocale: "ja",
  messages: {
    idle: { ja: "コピー" },
    copied: { ja: "コピーしたよ！" },
    failed: { ja: "コピーできませんでした" },
  },
});

/** @hime5 site.ui.copy-block.copy-message */
const CopyMessage = UiSchema.TaggedEnum({ ClickedCopy: {}, Copied: {}, FailedCopy: {} });

/** @hime5 site.ui.copy-block.copy-text */
const CopyText = Command.make("ui/CopyText", { args: { text: Schema.String } }, ({ text }) =>
  attempt(() => globalThis.navigator.clipboard.writeText(text)).pipe(
    Effect.match({
      onSuccess: () => CopyMessage.Copied(),
      onFailure: () => CopyMessage.FailedCopy(),
    }),
  ),
);

/** @stability experimental */
export const CopyBlock = Html.component({
  name: "CopyBlock",
  props: Schema.Struct({ text: Schema.String }),
  model: Schema.Struct({ status: Schema.Literals(["idle", "copied", "failed"]) }),
  message: CopyMessage,
}).make({
  init: () => ({ status: "idle" }),
  update: {
    ClickedCopy: (step) => step.run(CopyText.make({ text: step.props.text })),
    Copied: (step) => step.set({ status: "copied" }),
    FailedCopy: (step) => step.set({ status: "failed" }),
  },
  view: (html, { status }) => {
    const label = messages.text(status);
    const copy = Button(html, { size: "sm", onPress: CopyMessage.ClickedCopy() });
    const code = Code(html.code).attr("translate", "no").children(verbatim(html.props.text));
    const spoken = Arr.filter([label], () => status !== "idle");
    return Cluster(html.div, { gap: "sm", align: "center" }).children(
      code,
      copy.children(label),
      VisuallyHidden(html.output).children(...spoken),
    );
  },
});
