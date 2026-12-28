import { dashboardSchemas } from "@repo/dashboard-util-contract";
import { Option, Schema } from "effect";
import { Html } from "effect/ui/html";

import { toDashboard } from "#/action/index.ts";
import { SaveConsent } from "#/dashboard-api/index.ts";

import { answered, ConsentMessage, SAVED } from "./consent-answer.ts";
import { firstNoticeChannel } from "./consent-draft.ts";
import { consentPanel } from "./consent-panel.ts";

/** @stability experimental */
export const ConsentForm = Html.component({
  name: "ConsentForm",
  props: Schema.Struct({ settings: dashboardSchemas().GuildSettings }),
  model: Schema.Struct({
    picked: Schema.Option(Schema.String),
    status: Schema.Option(Schema.String),
  }),
  message: ConsentMessage,
}).make({
  init: ({ props }) => ({ picked: firstNoticeChannel(props.settings), status: Option.none() }),
  update: {
    Picked: (step, { channelId }) => step.evolve({ picked: Option.some(channelId) }),
    Submitted: (step) => {
      const { id: guildId } = step.props.settings;
      return Option.match(step.model.picked, {
        onNone: () => step.model,
        onSome: (noticeChannelId) => {
          const save = SaveConsent.make({ guildId, noticeChannelId }).pipe(answered);
          return step.evolve({ status: Option.none() }).run(save);
        },
      });
    },
    Answered: (step, { status }) => {
      if (status === SAVED) {
        return step.run(toDashboard);
      }
      return step.evolve({ status: Option.some(status) });
    },
  },
  view: (html, { picked, status }) => {
    const running = html.isRunning(SaveConsent);
    return consentPanel(html, { settings: html.props.settings, picked, status, running });
  },
});
