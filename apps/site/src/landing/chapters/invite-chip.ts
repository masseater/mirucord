import { shown, verbatim } from "@r_masseater/plover";
import { ButtonLink, Image } from "@r_masseater/plover/ui";
import { MASCOT_NAME } from "@repo/shared-util-site";
import { Schema } from "effect";
import { Html } from "effect/ui/html";

import { keepSession, NoModel } from "#/auth/index.ts";
import discord from "#/brand/discord-light.svg";
import { ReadInvite } from "#/dashboard-api/index.ts";
import { IconLine } from "#/ui/index.ts";

/** @hime5 site.landing.chapters.invite-chip.mark */
const MARK = { src: discord, alt: verbatim(""), width: 20, height: 20 };
/** @hime5 site.landing.chapters.invite-chip.label */
const LABEL = `${MASCOT_NAME}をサーバーに招待`;
/** @hime5 site.landing.chapters.invite-chip.full */
const FULL = verbatim("招待の受付を締め切りました");

/** @stability experimental */
export const InviteChip = Html.component({
  name: "InviteChip",
  model: NoModel,
  message: Schema.Never,
  queries: { invite: { query: ReadInvite, args: () => ({}) } },
}).make({
  init: keepSession,
  update: (step) => step.model,
  view: (html) =>
    shown(html, html.queries.invite, (invite) => {
      if (invite.status === "full") {
        return IconLine(html, { icon: "alert", text: FULL });
      }
      return ButtonLink(html, { href: invite.url, external: true, round: true }).children(
        Image(html, MARK),
        verbatim(LABEL),
      );
    }),
});
