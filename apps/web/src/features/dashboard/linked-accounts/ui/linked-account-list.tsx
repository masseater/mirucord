import { Array, pipe } from "effect";
import type { ReactNode } from "react";

import { LinkedAccountLine } from "#/features/dashboard/linked-accounts/ui/linked-account-line";
import type { PublicConnection } from "#/shared/discord/index.server";

export const LinkedAccountList = ({
  connections,
}: Readonly<{ connections: readonly PublicConnection[] }>): ReactNode => (
  <ul className="flex flex-col gap-2">
    {pipe(
      connections,
      Array.map((connection) => (
        <li key={`${connection.type}/${connection.name}`}>
          <LinkedAccountLine connection={connection} />
        </li>
      )),
    )}
  </ul>
);
