import { plain, verbatim } from "@r_masseater/plover";
import { Heading, Link, Main, Text } from "@r_masseater/plover/ui";
import { Array as Arr, pipe } from "effect";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import { NoProps, Panel } from "#/ui/index.ts";
import type { TextPage } from "#/ui/index.ts";

/** @hime5 site.legal.legal-page.contact */
const CONTACT = "本サービスに関するお問い合わせは、GitHub の Issues にて受け付ける。";
/** @hime5 site.legal.legal-page.issues-url */
const ISSUES_URL = "https://github.com/masseater/masseater.dev/issues";

/**
 * @hime5 site.legal.legal-page.section
 * @stability experimental
 */
export type Section = Readonly<{ heading: string; paragraphs: readonly string[] }>;

const panelOf = (html: Html.H<never>, { heading, paragraphs }: Section): View.Content<never> =>
  Panel(
    html,
    verbatim(heading),
    pipe(
      paragraphs,
      Arr.map((paragraph) => Text(html.p).children(verbatim(paragraph))),
    ),
  );

/** @stability experimental */
export const legalPage = <const Name extends string>(
  name: Name,
  {
    title,
    revised,
    sections,
  }: Readonly<{
    title: string;
    revised: string;
    sections: readonly Section[];
  }>,
): TextPage<Name> =>
  plain(name, NoProps, (html) => {
    const contact = Link(html, { href: ISSUES_URL, external: true }).children(verbatim(CONTACT));
    const panels = pipe(
      sections,
      Arr.map((section) => panelOf(html, section)),
    );
    return Main(html, { width: "md", gap: "lg" }).children(
      Heading(html, { level: 1 }).children(verbatim(title)),
      Text(html.p, { size: "sm", quiet: true }).children(verbatim(revised)),
      ...panels,
      html.p.children(contact),
    );
  });
