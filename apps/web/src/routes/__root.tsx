import { SERVICE_NAME } from "@repo/shared-util-site";
import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext } from "@tanstack/react-router";

import { RootDocument } from "#/shell";

import appCss from "#/styles.css?url";

/** @hime5 web.app.routes.root.router-context */
export interface RouterContext {
  readonly queryClient: QueryClient;
}

/** @hime5 web.app.routes.root.route */
export const Route = createRootRouteWithContext<RouterContext>()({
  head: () => ({
    meta: [
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "color-scheme", content: "light dark" },
      { title: SERVICE_NAME },
    ],
    links: [
      { rel: "icon", href: "/favicon.ico", sizes: "16x16 32x32 48x48" },
      { rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon-32x32.png" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png" },
      { rel: "stylesheet", href: appCss },
    ],
  }),
  shellComponent: RootDocument,
});
