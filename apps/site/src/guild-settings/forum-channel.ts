import { shown } from "@r_masseater/plover";
import { Button, Icon, Stack, Text } from "@r_masseater/plover/ui";
import { Array as Arr, Boolean, Option, Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { ChevronDown, ChevronRight } from "lucide";

import { ReadForumPosts } from "#/dashboard-api/index.ts";
import { ChannelLabel } from "#/guild-parts/index.ts";

import { forumPostList } from "./forum-post-list.ts";
import { messages } from "./messages.ts";

const ariaOf = Boolean.match({ onTrue: () => "true" as const, onFalse: () => "false" as const });

const chevronOf = Boolean.match({ onTrue: () => ChevronDown, onFalse: () => ChevronRight });

/** @hime5 site.guild-settings.forum-channel.forum-message */
const ForumMessage = UiSchema.TaggedEnum({ Toggled: {} });

/** @stability experimental */
export const ForumChannel = Html.component({
  name: "ForumChannel",
  props: Schema.Struct({
    guildId: Schema.String,
    channelId: Schema.String,
    name: Schema.String,
    posts: Schema.Int,
  }),
  model: Schema.Struct({ expanded: Schema.Boolean }),
  message: ForumMessage,
  queries: {
    posts: {
      query: ReadForumPosts,
      args: ({ model, props: { guildId, channelId } }) =>
        Option.liftPredicate({ guildId, channelId }, () => model.expanded).pipe(
          Option.getOrUndefined,
        ),
    },
  },
}).make({
  init: () => ({ expanded: false }),
  update: { Toggled: (step) => step.set({ expanded: !step.model.expanded }) },
  view: (html, { expanded }) => {
    const { name, posts: count } = html.props;
    const list = shown(html, html.queries.posts, (found) =>
      html.div.children(forumPostList(html, found)),
    );
    const counted = Text(html.span, { size: "sm", quiet: true }).children(
      messages.text("posts", { count }),
    );
    const chevron = Icon(html, { node: chevronOf(expanded), size: "sm" });
    const toggle = Button(html, {
      variant: "ghost",
      size: "sm",
      onPress: ForumMessage.Toggled(),
    }).attr("aria-expanded", ariaOf(expanded));
    return Stack(html.div, { gap: "sm", align: "start" }).children(
      toggle.children(chevron, ChannelLabel(html, { kind: "forum", name }), counted),
      ...Arr.filter([list], () => expanded),
    );
  },
});
