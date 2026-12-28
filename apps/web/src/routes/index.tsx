import { MASCOT_NAME, SERVICE_NAME, SITE_ORIGIN } from "@repo/shared-util-site";
import { createFileRoute } from "@tanstack/react-router";

import { HomePage, loadHomePage } from "#/home";

import type { RouterContext } from "./__root.tsx";

/** @hime5 web.app.routes.title */
const TITLE = `${SERVICE_NAME} | Discord の思い出を${MASCOT_NAME}と見つけよう`;
/** @hime5 web.app.routes.description */
const DESCRIPTION = `Discord サーバーの昔の会話や名場面を${MASCOT_NAME}がさがしてきます。${MASCOT_NAME}を招待するだけで使えます。`;

/** @hime5 web.app.routes.route */
export const Route = createFileRoute("/")({
  loader: ({ context }: { readonly context: RouterContext }) => loadHomePage(context.queryClient),
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:locale", content: "ja_JP" },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
    ],
    links: [{ rel: "canonical", href: SITE_ORIGIN }],
  }),
  component: HomePage,
});
