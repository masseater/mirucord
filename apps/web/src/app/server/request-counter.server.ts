import { Clock, Effect } from "effect";

import { TracedDurableObject } from "#/shared/observability/index.server";

/** @hime5 web.app.server.request-counter-server.one-hit */
const ONE_HIT = 1;
/** @hime5 web.app.server.request-counter-server.never */
const NEVER = 0;
/** @hime5 web.app.server.request-counter-server.no-hits */
const NO_HITS = 0;
/** @hime5 web.app.server.request-counter-server.ms-per-second */
const MS_PER_SECOND = 1000;

export class RequestCounter extends TracedDurableObject {
  #windowStart = NEVER;
  #hits = NO_HITS;

  #count(now: number, periodSeconds: number): number {
    if (now - this.#windowStart >= periodSeconds * MS_PER_SECOND) {
      this.#windowStart = now;
      this.#hits = NO_HITS;
    }
    this.#hits += ONE_HIT;
    return this.#hits;
  }

  public hit(limit: number, periodSeconds: number): Promise<boolean> {
    return this.traced(
      Clock.currentTimeMillis.pipe(Effect.map((now) => this.#count(now, periodSeconds) <= limit)),
    );
  }
}
