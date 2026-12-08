import type { ReactNode } from "react";

import { FlowDiagram } from "#/features/home/flow/flow-diagram";

export const FlowFigure = (): ReactNode => (
  <div className="bg-milk text-ink @container mt-1 max-w-3xl rounded-lg p-4 md:p-8">
    <FlowDiagram layout="row" />
    <FlowDiagram layout="column" />
  </div>
);
