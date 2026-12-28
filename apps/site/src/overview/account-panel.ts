import { verbatim } from "@r_masseater/plover";
import { Text } from "@r_masseater/plover/ui";
import { Effect, Schema } from "effect";
import { Command } from "effect/ui";

import { ActionMessage, confirmedAction, expired, FAILED } from "#/action/index.ts";
import { deleteAccount, SignOut } from "#/auth/index.ts";
import type { Drawn } from "#/dashboard-api/index.ts";
import { Panel } from "#/ui/index.ts";
import type { Drawing } from "#/ui/index.ts";

import { messages } from "./messages.ts";

const { text } = messages;

/** @hime5 site.overview.account-panel.deleted */
const DELETED = "deleted";

/** @hime5 site.overview.account-panel.remove-account */
const RemoveAccount = Command.make("overview/RemoveAccount", {}, () =>
  deleteAccount.pipe(
    Effect.match({
      onSuccess: () => ActionMessage.Answered({ status: DELETED }),
      onFailure: () => ActionMessage.Answered({ status: FAILED }),
    }),
  ),
);

const DeleteAccount = confirmedAction("DeleteAccount", {
  props: Schema.Struct({ name: Schema.String }),
  label: () => text("deleteAccount"),
  description: () => text("irreversible"),
  confirm: () => text("deleteConfirm"),
  answers: { [FAILED]: expired(() => text("removeFailed")) },
  command: () => RemoveAccount.make({}),
});

/** @stability experimental */
export const AccountPanel = (html: Drawing<never>, name: string): Drawn<never> =>
  Panel(html, text("account"), [
    Text(html.p, { bold: true }).attr("translate", "no").children(verbatim(name)),
    SignOut(html, { props: {} }),
    DeleteAccount(html, { props: { name } }),
  ]);
