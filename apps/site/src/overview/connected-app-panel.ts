import { verbatim } from "@r_masseater/plover";
import { Cluster, List, Stack, Text } from "@r_masseater/plover/ui";
import { Array as Arr, Option, Schema, pipe } from "effect";

import { actionButton, answered, FAILED, failure, SIGNED_OUT } from "#/action/index.ts";
import type { ConnectedApp } from "#/contract/index.ts";
import { DisconnectApp } from "#/dashboard-api/index.ts";
import type { Drawn } from "#/dashboard-api/index.ts";
import { dateText, Panel } from "#/ui/index.ts";
import type { Drawing, Label, Shown } from "#/ui/index.ts";

import { messages } from "./messages.ts";

const { text } = messages;

const Disconnect = actionButton("Disconnect", {
  props: Schema.Struct({ clientId: Schema.String, name: Schema.String }),
  label: () => text("disconnect"),
  answers: { signedOut: SIGNED_OUT, [FAILED]: failure(() => text("disconnectFailed")) },
  command: ({ clientId }) => DisconnectApp.make({ clientId }).pipe(answered),
});

const shownTime = (epoch: number | null): Label =>
  Option.fromNullOr(epoch).pipe(
    Option.map(dateText),
    Option.getOrElse(() => text("unknown")),
  );

const dateOf = (html: Drawing<never>, label: Label, epoch: number | null): Shown<never> => {
  const date = html.dd.children(shownTime(epoch));
  return Cluster(html.div, { gap: "sm" }).children(html.dt.children(label), date);
};

const rowOf =
  (html: Drawing<never>) =>
  ({ clientId, name, connectedAt, updatedAt }: ConnectedApp): Drawn<never> => {
    const title = Text(html.p, { bold: true }).attr("translate", "no").children(verbatim(name));
    const dates = Text(html.dl, { size: "sm", quiet: true }).children(
      dateOf(html, text("connectedAt"), connectedAt),
      dateOf(html, text("updatedAt"), updatedAt),
    );
    const facts = Stack(html.div, { gap: "xs" }).children(title, dates);
    const disconnect = Disconnect(html, { key: clientId, props: { clientId, name } });
    const row = Cluster(html.div, { gap: "md", justify: "between", align: "center" });
    return html.li.children(row.children(facts, disconnect));
  };

/** @stability experimental */
export const connectedAppPanels = (
  html: Drawing<never>,
  apps: readonly ConnectedApp[],
): readonly Drawn<never>[] => {
  const rows = pipe(apps, Arr.map(rowOf(html)));
  const list = List(html.ul, { gap: "md", divided: true }).children(...rows);
  const panel = Panel(html, text("apps"), [list]);
  return Arr.filter([panel], () => Arr.isReadonlyArrayNonEmpty(rows));
};
