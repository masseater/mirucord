import { plain } from "@r_masseater/plover";

import { NoProps } from "#/ui/index.ts";

import {
  faqChapter,
  featuresChapter,
  forumChapter,
  howChapter,
  safetyChapter,
  startChapter,
  topChapter,
  whyChapter,
} from "./chapters/index.ts";
import { ClientFrame } from "./frame/index.ts";

/** @stability experimental */
export const LandingPage = plain("LandingPage", NoProps, (html) =>
  ClientFrame(html, [
    topChapter(html),
    whyChapter(html),
    forumChapter(html),
    howChapter(html),
    featuresChapter(html),
    startChapter(html),
    safetyChapter(html),
    faqChapter(html),
  ]),
);
