import type { ReactNode } from "react";

/** @hime5 web.features.home.problem.finale-count.label */
const LABEL = "キャンプの思い出";
/** @hime5 web.features.home.problem.finale-count.count */
const COUNT = "8";
/** @hime5 web.features.home.problem.finale-count.unit */
const UNIT = "件";

export const FinaleCount = (): ReactNode => (
  <p className="finale-count finale-part font-maru grid justify-items-start font-black">
    <span className="finale-label finale-part bg-milk text-ink">{LABEL}</span>
    <span className="finale-number finale-part text-butter-deep">
      {COUNT}
      <span className="finale-unit text-milk">{UNIT}</span>
    </span>
  </p>
);
