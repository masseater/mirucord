import { run } from "@r_masseater/masseater-utils/workers-tracing/effect";
import { queryOptions } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";

import { invite } from "./invite.server.ts";
import type { Invite } from "./invite.server.ts";

const getInvite = createServerFn({ method: "GET" }).handler(() => run(invite));

/** @hime5 web.features.home.steps.api.invite.invite-query */
export const inviteQuery = queryOptions({
  queryKey: ["invite"],
  queryFn: () => getInvite(),
});

export const loadHomePage = (queryClient: QueryClient): Promise<Invite> =>
  queryClient.query(inviteQuery);
