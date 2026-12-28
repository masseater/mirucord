/** @hime5 site.guide.guide-block.flow-edge */
export type FlowEdge = Readonly<{ from: string; label: string; to: string }>;

/** @hime5 site.guide.guide-block.guide-block */
export type GuideBlock =
  | Readonly<{ type: "text"; text: string }>
  | Readonly<{ type: "list"; items: readonly string[] }>
  | Readonly<{ type: "steps"; items: readonly string[] }>
  | Readonly<{ type: "code"; code: string }>
  | Readonly<{ type: "table"; head: readonly string[]; rows: readonly (readonly string[])[] }>
  | Readonly<{ type: "flow"; edges: readonly FlowEdge[] }>;

/** @hime5 site.guide.guide-block.guide-section */
export type GuideSection = Readonly<{ heading: string; blocks: readonly GuideBlock[] }>;

/** @hime5 site.guide.guide-block.guide-content */
export type GuideContent = Readonly<{
  title: string;
  tip: string;
  lead: string;
  sections: readonly GuideSection[];
}>;
