import { useMutation } from "@tanstack/react-query";
import { Option } from "effect";
import { useCallback } from "react";
import type { ReactNode } from "react";

import {
  purgeStoredChannel,
  FeedbackLine,
  FORBIDDEN,
  mutationFeedback,
  SIGNED_OUT,
  success,
  useReturnToDashboard,
} from "#/shared/dashboard";
import { PopButton } from "#/shared/ui/pop-button";

/** @hime5 web.features.dashboard.guild-settings.ui.purge-channel-button.label */
const LABEL = "今すぐ削除";
/** @hime5 web.features.dashboard.guild-settings.ui.purge-channel-button.results */
const RESULTS = {
  purged: Option.none(),
  notPaused: success("取り込みを再開したので削除しませんでした"),
  forbidden: FORBIDDEN,
  signedOut: SIGNED_OUT,
} as const;

const purgeFeedback = mutationFeedback({
  pending: Option.none(),
  failed: "削除できませんでした",
  result: (status: keyof typeof RESULTS) => RESULTS[status],
});

export const PurgeChannelButton = ({
  guildId,
  channelId,
  channelName,
}: Readonly<{ guildId: string; channelId: string; channelName: string }>): ReactNode => {
  const returnToDashboard = useReturnToDashboard();
  const { mutate, status, data } = useMutation({
    mutationFn: purgeStoredChannel,
    onSuccess: () => returnToDashboard("stay"),
  });
  const purge = useCallback(() => {
    mutate({ guildId, channelId });
  }, [channelId, guildId, mutate]);
  return (
    <>
      <PopButton tone="danger" size="sm" disabled={status === "pending"} onClick={purge}>
        {LABEL}
        <span className="sr-only">{`（#${channelName}）`}</span>
      </PopButton>
      <FeedbackLine feedback={purgeFeedback(status, Option.fromUndefinedOr(data))} />
    </>
  );
};
