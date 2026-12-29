import type { SettingsChannel } from "#/contract/index.ts";

/** @hime5 site.landing.places.place */
export type Place =
  | Readonly<{ type: "channel"; name: string; kind: SettingsChannel["kind"] }>
  | Readonly<{ type: "thread"; name: string; parent: string }>;

/** @hime5 site.landing.places.places */
export const PLACES = {
  announce: { type: "channel", name: "お知らせ", kind: "announcement" },
  campPlan: { type: "thread", name: "キャンプ計画", parent: "ざつだん" },
  hitori: { type: "channel", name: "ひとりごと", kind: "text" },
  recipe: { type: "channel", name: "レシピ", kind: "forum" },
  photo: { type: "channel", name: "しゃしん", kind: "text" },
  kansou: { type: "channel", name: "かんそう", kind: "text" },
  hansei: { type: "thread", name: "反省会", parent: "かんそう" },
  game: { type: "channel", name: "げーむ部", kind: "text" },
} as const satisfies Readonly<Record<string, Place>>;

export type PlaceId = keyof typeof PLACES;
