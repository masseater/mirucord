import { Cluster, List, Stack } from "@r_masseater/plover/ui";
import { Array as Arr, Schema, pipe } from "effect";
import type { Html } from "effect/ui/html";

import { actionButton, answered, SIGNED_OUT } from "#/action/index.ts";
import { LoadConnections, ReloadConnections } from "#/auth/index.ts";
import type { PublicConnection } from "#/contract/index.ts";
import { WithdrawLinkedAccounts } from "#/dashboard-api/index.ts";
import type { Drawn } from "#/dashboard-api/index.ts";

import { LinkedAccountLine } from "./linked-account-line.ts";
import { messages } from "./messages.ts";

const { text } = messages;

const Withdraw = actionButton("WithdrawLinkedAccounts", {
  props: Schema.Struct({ name: Schema.String }),
  label: () => text("withdraw"),
  answers: { signedOut: SIGNED_OUT },
  command: () => WithdrawLinkedAccounts.make({}).pipe(answered),
});

const lineOf =
  (html: Html.H<never>) =>
  (connection: PublicConnection): Drawn<never> =>
    html.li.children(LinkedAccountLine(html, connection));

const listed = (html: Html.H<never>, found: readonly PublicConnection[]): Drawn<never> => {
  const lines = pipe(found, Arr.map(lineOf(html)));
  const buttons = Cluster(html.div, { gap: "sm" }).children(
    ReloadConnections(html, { props: {} }),
    Withdraw(html, { props: { name: text("subject") } }),
  );
  return Stack(html.div, { gap: "md" }).children(
    List(html.ul, { gap: "sm" }).children(...lines),
    buttons,
  );
};

/** @stability experimental */
export const publishedAccounts = (
  html: Html.H<never>,
  published: readonly PublicConnection[],
): Drawn<never> =>
  Arr.match(published, {
    onEmpty: () => LoadConnections(html, { props: {} }),
    onNonEmpty: (found) => listed(html, found),
  });
