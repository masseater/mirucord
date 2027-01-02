import { Icon, Toggle } from "@r_masseater/plover/ui";
import { Array as Arr } from "effect";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";
import { Check } from "lucide";

type PickOptions<Msg> = Readonly<{ pressed: boolean; onToggle: Msg; label: View.Content<Msg> }>;

/** @stability experimental */
export const PickToggle = <Msg>(
  html: Html.H<Msg>,
  { pressed, onToggle, label }: PickOptions<Msg>,
): View.Content<Msg> => {
  const mark = Icon(html, { node: Check, size: "sm" });
  const marks = Arr.filter([mark], () => pressed);
  return Toggle(html, { props: { pressed }, onToggle: () => onToggle }).children(...marks, label);
};
