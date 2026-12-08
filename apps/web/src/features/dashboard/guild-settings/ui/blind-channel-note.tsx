import { Array } from "effect";
import type { ReactNode } from "react";

import { MASCOT_NAME } from "#/shared/config";
import type { SettingsChannel } from "#/shared/dashboard/index.server";
import { IconLine } from "#/shared/ui/icon-line";

const EMPTY = `${MASCOT_NAME}が見られるチャンネルがありません`;

export const BlindChannelNote = ({
  channels,
}: Readonly<{ channels: readonly SettingsChannel[] }>): ReactNode =>
  Array.isReadonlyArrayEmpty(channels) && (
    <IconLine icon="hidden" tone="strong">
      {EMPTY}
    </IconLine>
  );
