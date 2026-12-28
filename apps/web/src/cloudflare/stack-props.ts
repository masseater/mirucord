import { state } from "@alchemy.run/cloudflare";
import { sampledStackProps } from "@r_masseater/cloudflare-site/traced-providers";
import type { StackProps } from "alchemy/Stack";
import { Layer } from "effect";

import { workerIssuesProvider } from "./worker-issues.ts";

const { providers } = sampledStackProps({ traceSampleRate: 0.1 });

/** @hime5 web.cloudflare.stack-props.stack-providers */
const stackProviders = workerIssuesProvider.pipe(Layer.provideMerge(providers));

type Provided = Layer.Success<typeof stackProviders>;

/** @stability experimental */
export const stackProps = (): Pick<StackProps<Provided>, "providers" | "state"> => ({
  providers: stackProviders,
  state: state(),
});
