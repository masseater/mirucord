import type { Badge } from "@r_masseater/plover/ui";
import { MASCOT_NAME } from "@repo/shared-util-site";

export type Tone = NonNullable<NonNullable<Parameters<typeof Badge>[1]>["tone"]>;

/** @hime5 site.landing.members.author */
export type Author = Readonly<{ name: string; tone: Tone }> &
  (Readonly<{ kind: "bot" }> | Readonly<{ kind: "member"; initial: string }>);

/** @hime5 site.landing.members.miru */
export const MIRU: Author = { kind: "bot", name: MASCOT_NAME, tone: "lavenderDeep" };

/** @hime5 site.landing.members.members */
export const MEMBERS = {
  yui: { kind: "member", initial: "ゆ", name: "ゆい", tone: "pinkDeep" },
  kenta: { kind: "member", initial: "け", name: "kenta", tone: "success" },
  tanaka: { kind: "member", initial: "た", name: "たなか", tone: "skyDeep" },
  miho: { kind: "member", initial: "み", name: "みほ", tone: "butterDeep" },
} as const satisfies Readonly<Record<string, Author>>;
