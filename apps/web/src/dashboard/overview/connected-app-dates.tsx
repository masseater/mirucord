import { Option } from "effect";
import type { ReactNode } from "react";

import type { ConnectedApp } from "#/auth/index.server";
import { dateFormat } from "#/dashboard/core";

/** @hime5 web.features.dashboard.overview.ui.connected-app-dates.connected-at */
const CONNECTED_AT = "つないだ日時";
/** @hime5 web.features.dashboard.overview.ui.connected-app-dates.updated-at */
const UPDATED_AT = "更新日時";
/** @hime5 web.features.dashboard.overview.ui.connected-app-dates.unknown */
const UNKNOWN = "不明";

const formatted = (epoch: number | null): string =>
  Option.match(Option.fromNullOr(epoch), {
    onNone: () => UNKNOWN,
    onSome: (value) => dateFormat.format(value),
  });

export const ConnectedAppDates = ({ app }: Readonly<{ app: ConnectedApp }>): ReactNode => (
  <dl className="text-dc-muted grid w-full grid-cols-2 gap-y-1 text-sm">
    <dt className="font-bold">{CONNECTED_AT}</dt>
    <dd>{formatted(app.connectedAt)}</dd>
    <dt className="font-bold">{UPDATED_AT}</dt>
    <dd>{formatted(app.updatedAt)}</dd>
  </dl>
);
