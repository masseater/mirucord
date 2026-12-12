import { runner } from "@r_masseater/masseater-utils/workers-tracing/effect";
import { DurableObject } from "cloudflare:workers";

import { databaseLayer } from "#/db/index.server";

export const runTraced = runner(databaseLayer);

export abstract class TracedDurableObject extends DurableObject {
  protected readonly traced = runTraced;
}
