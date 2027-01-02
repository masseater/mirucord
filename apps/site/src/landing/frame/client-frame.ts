import { verbatim } from "@r_masseater/plover";
import {
  ButtonLink,
  Cluster,
  Link,
  MainRegion,
  PageFooter,
  SidebarFrame,
  SidebarInset,
  Text,
  TopBar,
} from "@r_masseater/plover/ui";
import {
  DASHBOARD_PATH,
  PRIVACY_PATH,
  SERVICE_NAME,
  SITE_HOST,
  TERMS_PATH,
} from "@repo/shared-util-site";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import { story } from "#/landing/channels.ts";
import { Mascot } from "#/ui/index.ts";

import { headerBar } from "./channel-header.ts";
import { composer } from "./composer.ts";
import { jumpBar, sidebar } from "./sidebar.ts";

/** @hime5 site.landing.frame.client-frame.sign-in */
const SIGN_IN = "ログイン";
/** @hime5 site.landing.frame.client-frame.unofficial */
const UNOFFICIAL = "Discord 非公式";
/** @hime5 site.landing.frame.client-frame.mascot-size */
const MASCOT_SIZE = 24;
/** @hime5 site.landing.frame.client-frame.privacy */
const PRIVACY = "プライバシーポリシー";
/** @hime5 site.landing.frame.client-frame.terms */
const TERMS = "利用規約";
/** @hime5 site.landing.frame.client-frame.notice */
const NOTICE = `Discord は Discord Inc. の商標です。${SERVICE_NAME} は Discord Inc. とは関係ありません。`;

const titleBar = (html: Html.H<never>): View.Content<never> => {
  const brand = Link(html, { href: "#top", quiet: true });
  const name = Text(html.span, { bold: true }).children(verbatim(SERVICE_NAME));
  const note = Text(html.span, { size: "xs", bold: true, tone: "muted" });
  const words = Cluster(html.span, { gap: "sm", align: "center", nowrap: true }).children(
    Mascot(html, { size: MASCOT_SIZE }),
    name,
    note.children(verbatim(UNOFFICIAL)),
  );
  const signIn = ButtonLink(html, { href: DASHBOARD_PATH, size: "sm", round: true });
  return TopBar(html.header, { slim: true, tone: "rail" }).children(
    brand.children(words),
    signIn.children(verbatim(SIGN_IN)),
  );
};

const footer = (html: Html.H<never>): View.Content<never> => {
  const link = (
    href: typeof PRIVACY_PATH | typeof TERMS_PATH,
    label: string,
  ): View.Content<never> => Link(html, { href, quiet: true }).children(verbatim(label));
  return PageFooter(html.footer).children(
    Text(html.span, { bold: true }).children(verbatim(SITE_HOST)),
    link(PRIVACY_PATH, PRIVACY),
    link(TERMS_PATH, TERMS),
    html.span.children(verbatim(NOTICE)),
  );
};

/** @stability experimental */
export const ClientFrame = <Needs = never>(
  html: Html.H<never>,
  chapters: readonly View.Content<never, Needs>[],
): View.Content<never, Needs> => {
  const column = SidebarInset(html.div).children(
    jumpBar(html),
    MainRegion(html).children(headerBar(html), ...chapters),
    composer(html),
    footer(html),
  );
  const frame = SidebarFrame(html.div, { collapsed: false, dense: true });
  return story.Scope(html.div).children(titleBar(html), frame.children(sidebar(html), column));
};
