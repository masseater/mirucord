import { createFileRoute } from "@tanstack/react-router";

import { GuildSettingsPage, guildPageQuery } from "#/app/dashboard";
import { SERVICE_NAME } from "#/shared/config";

/** @hime5 web.app.routes.dashboard-guild-id.route */
export const Route = createFileRoute("/dashboard/$guildId")({
  loader: ({ context, params }) => context.queryClient.query(guildPageQuery(params.guildId)),
  head: () => ({ meta: [{ title: `サーバーの設定 | ${SERVICE_NAME}` }] }),
  component: GuildSettingsPage,
});
