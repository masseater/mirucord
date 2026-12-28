import { Icon, Toggle } from "@r_masseater/plover/ui";
import { Array as Arr } from "effect";
import { Check } from "lucide";

import type { Drawing, Shown } from "./view.ts";

type PickOptions<Msg> = Readonly<{ pressed: boolean; onToggle: Msg; label: Shown<Msg> }>;

/** @stability experimental */
export const PickToggle = <Msg>(
  html: Drawing<Msg>,
  { pressed, onToggle, label }: PickOptions<Msg>,
): Shown<Msg> => {
  const mark = Icon(html, { node: Check, size: "sm" });
  const marks = Arr.filter([mark], () => pressed);
  return Toggle(html, { props: { pressed }, onToggle: () => onToggle }).children(...marks, label);
};
