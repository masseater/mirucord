import type { plain } from "@r_masseater/plover";
import { Schema } from "effect";

/**
 * @hime5 site.ui.no-props.no-props
 * @stability experimental
 */
export const NoProps = Schema.Struct({});

/** @stability experimental */
export type TextPage<Name extends string> = ReturnType<
  typeof plain<Name, typeof NoProps.Type, never>
>;
