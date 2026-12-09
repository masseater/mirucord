import { beaconHtml } from "@r_masseater/masseater-utils/ui/web-analytics";
import { env } from "cloudflare:workers";
import { Effect, Option, String as Str, pipe } from "effect";

const injectBeacon = (response: Response, tag: string): Response =>
  new HTMLRewriter()
    .on("head", {
      element: (head) => {
        head.append(tag, { html: true });
      },
    })
    .transform(response);

const withBeacon = (response: Response): Response =>
  pipe(
    Option.liftPredicate(beaconHtml(env.CF_BEACON_TOKEN), Str.isNonEmpty),
    Option.match({
      onNone: () => response,
      onSome: (tag) => injectBeacon(response, tag),
    }),
  );

export const withWebAnalytics = (response: Response): Effect.Effect<Response> =>
  pipe(
    Option.fromNullishOr(response.headers.get("Content-Type")),
    Option.filter(Str.startsWith("text/html")),
    Option.match({
      onNone: () => Effect.succeed(response),
      onSome: () => Effect.sync(() => withBeacon(response)),
    }),
  );
