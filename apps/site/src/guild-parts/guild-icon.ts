import { verbatim } from "@r_masseater/plover";
import { Badge, Image } from "@r_masseater/plover/ui";
import { Array as Arr, Option } from "effect";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import type { ReadableGuild } from "#/contract/index.ts";

/** @hime5 site.guild-parts.guild-icon.size */
const SIZE = 40;
/** @hime5 site.guild-parts.guild-icon.decorative */
const DECORATIVE = verbatim("");

const initialOf = (name: string): string =>
  Option.getOrElse(Arr.head(Arr.fromIterable(name)), () => "");

/** @stability experimental */
export const GuildIcon = <Msg>(
  html: Html.H<Msg>,
  { name, iconUrl }: Pick<ReadableGuild, "name" | "iconUrl">,
): View.Content<Msg> =>
  Option.match(Option.fromNullOr(iconUrl), {
    onNone: () =>
      Badge(html.span)
        .attr("aria-hidden", "true")
        .children(verbatim(initialOf(name))),
    onSome: (src) => Image(html, { src, alt: DECORATIVE, round: true, width: SIZE, height: SIZE }),
  });
