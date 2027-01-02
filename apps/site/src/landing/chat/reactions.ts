import { verbatim } from "@r_masseater/plover";
import { ChatReaction, ChatReactions, Text, VisuallyHidden } from "@r_masseater/plover/ui";
import { Array as Arr, pipe } from "effect";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

/** @hime5 site.landing.chat.reactions.reaction */
export type Reaction = Readonly<{ emoji: string; count: string; mine?: boolean }>;

/** @hime5 site.landing.chat.reactions.unit */
const UNIT = "件";
/** @hime5 site.landing.chat.reactions.mine */
const MINE = "、自分も押した";
/** @hime5 site.landing.chat.reactions.mine-mark */
const MINE_MARK = "✓";

const spokenOf = ({ emoji, count, mine }: Reaction): string =>
  Arr.join([`${emoji} ${count}${UNIT}`, ...Arr.filter([MINE], () => mine === true)], "");

const countOf = ({ count, mine }: Reaction): string =>
  Arr.join([count, ...Arr.filter([MINE_MARK], () => mine === true)], " ");

const reactionOf =
  (html: Html.H<never>) =>
  (item: Reaction): View.Content<never> => {
    const spoken = verbatim(spokenOf(item));
    const count = verbatim(countOf(item));
    return ChatReaction(html.li, { mine: item.mine === true }).children(
      VisuallyHidden(html.span).children(spoken),
      html.span.attr("aria-hidden", "true").children(verbatim(item.emoji)),
      Text(html.span, { size: "xs", bold: true }).attr("aria-hidden", "true").children(count),
    );
  };

/** @stability experimental */
export const Reactions = (
  html: Html.H<never>,
  items: readonly Reaction[],
): readonly View.Content<never>[] =>
  pipe(
    Arr.liftPredicate(Arr.isReadonlyArrayNonEmpty)(items),
    Arr.map((found) => {
      const shown = pipe(found, Arr.map(reactionOf(html)));
      return ChatReactions(html.ul).children(...shown);
    }),
  );
