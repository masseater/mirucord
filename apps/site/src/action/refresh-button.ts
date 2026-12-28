import { Button } from "@r_masseater/plover/ui";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { RefreshDashboard } from "#/dashboard-api/index.ts";

import { messages } from "./messages.ts";

/** @hime5 site.action.refresh-button.refresh-message */
const RefreshMessage = UiSchema.TaggedEnum({ Clicked: {} });

/** @stability experimental */
export const RefreshButton = Html.component({
  name: "RefreshButton",
  model: Schema.Struct({}),
  message: RefreshMessage,
}).make({
  init: () => ({}),
  update: { Clicked: (step) => step.run(RefreshDashboard.make({})) },
  view: (html) =>
    Button(html, { size: "sm", variant: "outline", onPress: RefreshMessage.Clicked() }).children(
      messages.text("refresh"),
    ),
});
