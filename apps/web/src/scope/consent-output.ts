import { Schema } from "effect";

import { CONSENTS } from "./ingest-status.ts";

export const ConsentOutput = Schema.Literals(CONSENTS).annotate({
  description: "Nothing is stored before the admin allows it, so notConsented returns nothing",
});
