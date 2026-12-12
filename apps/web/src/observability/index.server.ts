import { runner } from "@r_masseater/masseater-utils/workers-tracing/effect";
import type { Run } from "@r_masseater/masseater-utils/workers-tracing/effect";
import { DurableObject } from "cloudflare:workers";
import { Layer } from "effect";

import { databaseLayer } from "#/db/index.server";
import type { Database } from "#/db/index.server";

export const runTraced = runner(databaseLayer);

export const tracedWith = <Services>(services: Layer.Layer<Services>): Run<Database | Services> =>
  runner(Layer.mergeAll(databaseLayer, services));

export abstract class TracedDurableObject extends DurableObject {
  protected readonly traced = runTraced;
}
