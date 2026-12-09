import type { ReactNode } from "react";

import { MCP_URL } from "#/config";
import { CopyBlock, Panel } from "#/ui";

export const McpUrlPanel = ({ title }: Readonly<{ title: string }>): ReactNode => (
  <Panel accent="border-lavender-deep">
    <h2 className="text-dc-bright font-maru text-xl font-black">{title}</h2>
    <CopyBlock text={MCP_URL} />
  </Panel>
);
