import { Array as Arr, pipe } from "effect";

import { CHANNELS } from "#/landing/channels.ts";
import type { Channel } from "#/landing/channels.ts";
import type { Place, PlaceId } from "#/landing/places.ts";

import { GUIDES } from "./guides.ts";

/** @hime5 site.landing.frame.sidebar-rows.news */
export type News =
  | Readonly<{ status: "read" }>
  | Readonly<{ status: "unread" }>
  | Readonly<{ status: "mention"; count: string }>;

/** @hime5 site.landing.frame.sidebar-rows.row */
export type Row =
  | Readonly<{ type: "chapter"; channel: Channel }>
  | Readonly<{ type: "guide"; guide: (typeof GUIDES)[number] }>
  | Readonly<{ type: "peek"; id: PlaceId; news: News }>
  | Readonly<{ type: "idle"; place: Place; news: News }>;

/** @hime5 site.landing.frame.sidebar-rows.category */
export type Category = Readonly<{ name: string; rows: readonly Row[] }>;

/** @hime5 site.landing.frame.sidebar-rows.read */
const READ: News = { status: "read" };
/** @hime5 site.landing.frame.sidebar-rows.unread */
const UNREAD: News = { status: "unread" };

const chapter = (channel: Channel): Row => ({ type: "chapter", channel });
const peek = (id: PlaceId, news: News): Row => ({ type: "peek", id, news });
const idle = (place: Place): Row => ({ type: "idle", place, news: READ });

/** @hime5 site.landing.frame.sidebar-rows.guide-rows */
const GUIDE_ROWS: readonly Row[] = pipe(
  GUIDES,
  Arr.map((guide) => ({ type: "guide", guide })),
);

/** @hime5 site.landing.frame.sidebar-rows.jump-rows */
export const JUMP_ROWS: readonly Row[] = [
  chapter(CHANNELS.top),
  chapter(CHANNELS.why),
  chapter(CHANNELS.forum),
  chapter(CHANNELS.how),
  chapter(CHANNELS.features),
  chapter(CHANNELS.start),
  chapter(CHANNELS.safety),
  chapter(CHANNELS.faq),
  ...GUIDE_ROWS,
];

/** @hime5 site.landing.frame.sidebar-rows.categories */
export const CATEGORIES: readonly Category[] = [
  {
    name: "はじめに",
    rows: [
      peek("announce", { status: "mention", count: "2" }),
      idle({ type: "channel", name: "ルール", kind: "text" }),
    ],
  },
  {
    name: "ざつだん",
    rows: [
      chapter(CHANNELS.top),
      peek("campPlan", UNREAD),
      chapter(CHANNELS.why),
      peek("hitori", READ),
      peek("photo", UNREAD),
      peek("kansou", READ),
      peek("hansei", READ),
    ],
  },
  {
    name: "しゅみ",
    rows: [
      chapter(CHANNELS.forum),
      peek("recipe", UNREAD),
      peek("game", { status: "mention", count: "5" }),
    ],
  },
  {
    name: "mirucord",
    rows: [
      chapter(CHANNELS.how),
      chapter(CHANNELS.features),
      chapter(CHANNELS.start),
      chapter(CHANNELS.safety),
      chapter(CHANNELS.faq),
      ...GUIDE_ROWS,
    ],
  },
  { name: "イベント", rows: [] },
  {
    name: "ボイスチャンネル",
    rows: [
      idle({ type: "channel", name: "まったり部屋", kind: "voice" }),
      idle({ type: "channel", name: "夜の雑談会", kind: "stage" }),
    ],
  },
];
