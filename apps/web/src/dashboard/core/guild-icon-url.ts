import { CDNRoutes, ImageFormat, RouteBases } from "discord-api-types/v10";
import { Array as Arr, Option } from "effect";

/** @hime5 web.dashboard.core.guild-icon-url.icon-size */
const ICON_SIZE = "96";

export const guildIconUrl = (guildId: string, icon: string | null): string | null =>
  Option.fromNullOr(icon).pipe(
    Option.map((hash) => {
      const image = CDNRoutes.guildIcon(guildId, hash, ImageFormat.WebP);
      return Arr.join([RouteBases.cdn, image, "?size=", ICON_SIZE], "");
    }),
    Option.getOrNull,
  );
