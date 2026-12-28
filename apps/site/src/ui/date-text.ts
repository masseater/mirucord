import { formatDateTime } from "@r_masseater/plover";
import { DateTime } from "effect";

import type { Label } from "./view.ts";

/** @hime5 site.ui.date-text.style */
const STYLE = { timeZone: "Asia/Tokyo", dateStyle: "long", timeStyle: "short" } as const;

/** @stability experimental */
export const dateText = (millis: number): Label =>
  formatDateTime(DateTime.makeUnsafe(millis), STYLE);
