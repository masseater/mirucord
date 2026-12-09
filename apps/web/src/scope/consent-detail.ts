/** @hime5 web.shared.scope.model.consent-detail.consent-detail */
export type ConsentDetail =
  | Readonly<{ status: "awaiting" }>
  | Readonly<{ status: "withdrawing" }>
  | Readonly<{
      status: "granted";
      grantedBy: string;
      grantedAt: number;
      noticeChannelId: string;
    }>;
