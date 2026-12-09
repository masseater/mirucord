import type { MutationStatus } from "@tanstack/react-query";
import { Option } from "effect";
import type { ReactNode } from "react";

import { MASCOT_NAME } from "#/shared/config";
import {
  FeedbackLine,
  failure,
  fixable,
  FORBIDDEN,
  mutationFeedback,
  SIGNED_OUT,
} from "#/shared/dashboard";
import type { Feedback } from "#/shared/dashboard";
import type { ConsentResult } from "#/shared/dashboard/index.server";

/** @hime5 web.features.dashboard.guild-settings.ui.consent-result-message.answer */
export type Answer = ConsentResult | Readonly<{ status: "signedOut" }>;

const RESULTS: Readonly<Record<Answer["status"], Option.Option<Feedback>>> = {
  saved: Option.none(),
  forbidden: FORBIDDEN,
  invalid: fixable("refresh")("このチャンネルには投稿できません"),
  withdrawing: failure("削除が終わるまで同意できません"),
  noticeForbidden: failure(`${MASCOT_NAME}はこのチャンネルに投稿できません`),
  noticeMissing: fixable("refresh")("このチャンネルは見つかりません"),
  noticeFailed: failure("お知らせを投稿できませんでした"),
  signedOut: SIGNED_OUT,
};

const consentFeedback = mutationFeedback({
  pending: Option.none(),
  failed: "保存できませんでした",
  result: (status: Answer["status"]) => RESULTS[status],
});

export const ConsentResultMessage = ({
  status,
  result,
}: Readonly<{
  status: MutationStatus;
  result: Option.Option<Answer>;
}>): ReactNode => <FeedbackLine feedback={consentFeedback(status, result)} />;
