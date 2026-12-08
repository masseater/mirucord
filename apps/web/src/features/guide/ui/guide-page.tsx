import type { ReactNode } from "react";

import type { GuideContent } from "#/features/guide/model/guide-block";
import { GuideDocument } from "#/features/guide/ui/guide-document";

export const guidePage = ({ title, tip, lead, sections }: GuideContent): (() => ReactNode) => {
  const GuidePage = (): ReactNode => (
    <GuideDocument title={title} tip={tip} lead={lead} sections={sections} />
  );
  return GuidePage;
};
