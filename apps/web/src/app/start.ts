import { run } from "@r_masseater/masseater-utils/workers-tracing/effect";
import {
  requestSpan,
  serverFnSpan,
} from "@r_masseater/masseater-utils/workers-tracing/tanstack-start";
import { createMiddleware, createStart } from "@tanstack/react-start";
import { Effect, Record } from "effect";
import { Base64 } from "effect/encoding";

import { PAGE_HEADERS, pagePolicy } from "#/shared/config";

/** @hime5 web.app.start.nonce-bytes */
const NONCE_BYTES = 16;

/** @hime5 web.app.start.page-headers */
const pageHeaders = createMiddleware().server(({ next }) =>
  run(
    Effect.gen(function* secure() {
      const nonce = Base64.encode(crypto.getRandomValues(new Uint8Array(NONCE_BYTES)));
      const result = yield* Effect.promise(() => Promise.resolve(next({ context: { nonce } })));
      const secured = new Response(result.response.body, result.response);
      const headers = { ...PAGE_HEADERS, "Content-Security-Policy": pagePolicy(nonce) };
      for (const [name, value] of Record.toEntries(headers)) {
        secured.headers.set(name, value);
      }
      return { ...result, response: secured };
    }),
  ),
);

/** @hime5 web.app.start.start-instance */
export const startInstance = createStart(() => ({
  requestMiddleware: [requestSpan, pageHeaders],
  functionMiddleware: [serverFnSpan],
}));
