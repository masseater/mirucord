import type { verbatim } from "@r_masseater/plover";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

/** @stability experimental */
export type Label = ReturnType<typeof verbatim>;

/** @stability experimental */
export type Shown<Msg> = View.Content<Msg>;

/** @stability experimental */
export type Drawing<Msg> = Html.H<Msg>;
