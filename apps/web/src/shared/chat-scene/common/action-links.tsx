import type { ReactNode } from "react";

import { START_LINK } from "#/shared/chat-scene/common/start-link";
import type { ActionLink } from "#/shared/chat-scene/common/start-link";
import { PopButton } from "#/shared/ui/pop-button";
import type { PopSize } from "#/shared/ui/pop-variants";

export const ActionLinks = ({
  className,
  size,
  secondary,
}: Readonly<{
  className: string;
  size: Exclude<PopSize, "md">;
  secondary: ActionLink;
}>): ReactNode => (
  <div className={className}>
    <PopButton href={START_LINK.href} tone="primary" size={size}>
      {START_LINK.label}
    </PopButton>
    <PopButton href={secondary.href} tone="secondary" size={size}>
      {secondary.label}
    </PopButton>
  </div>
);
