import { storyline } from "@r_masseater/plover/ui";

import type { SettingsChannel } from "#/contract/index.ts";

/**
 * @hime5 site.landing.channels.story
 * @stability experimental
 */
export const story = storyline({
  chapters: { top: 1, why: 3, forum: 1, how: 1, features: 0, start: 0, safety: 0, faq: 0 },
  acts: ["scene"],
});

export type Chapter = Parameters<typeof story.reading>[0];

/** @hime5 site.landing.channels.channel */
export interface Channel {
  readonly id: Chapter;
  readonly name: string;
  readonly kind: SettingsChannel["kind"];
}

/** @hime5 site.landing.channels.channels */
export const CHANNELS = {
  top: { id: "top", name: "ざつだん", kind: "text" },
  why: { id: "why", name: "思い出", kind: "text" },
  forum: { id: "forum", name: "キャンプ部", kind: "forum" },
  how: { id: "how", name: "しくみ", kind: "text" },
  features: { id: "features", name: "とくちょう", kind: "text" },
  start: { id: "start", name: "はじめかた", kind: "text" },
  safety: { id: "safety", name: "あんしん", kind: "text" },
  faq: { id: "faq", name: "よくある質問", kind: "text" },
} as const satisfies Readonly<Record<Chapter, Channel>>;
