import type { ReactNode } from "react";

import { MASCOT_NAME } from "#/shared/config";
import { IconLine } from "#/shared/ui/icon-line";
import { PopButton } from "#/shared/ui/pop-button";

/** @hime5 web.features.dashboard.overview.ui.next-steps.invite-guide.note */
const NOTE = "管理者さんだけが招待できます";
/** @hime5 web.features.dashboard.overview.ui.next-steps.invite-guide.invite */
const INVITE = `${MASCOT_NAME}をサーバーに招待`;

export const InviteGuide = ({ inviteUrl }: Readonly<{ inviteUrl: string }>): ReactNode => (
  <>
    <IconLine icon="admin" tone="muted" size="sm">
      {NOTE}
    </IconLine>
    <PopButton href={inviteUrl} tone="secondary" size="sm">
      {INVITE}
    </PopButton>
  </>
);
