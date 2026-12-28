import { settled, verbatim } from "@r_masseater/plover";
import { Option } from "effect";
import type { AsyncResult } from "effect/reactivity";

import type { GuildPage } from "#/contract/index.ts";
import type { Label } from "#/ui/index.ts";

import { messages } from "./messages.ts";

const { text } = messages;

type ReadyPage = Extract<GuildPage, Readonly<{ status: "ready" }>>;

const isReady = (found: GuildPage): found is ReadyPage => found.status === "ready";

/** @stability experimental */
export const guildTitle = (result: AsyncResult.AsyncResult<GuildPage>): Label =>
  settled(result).pipe(
    Option.filter(isReady),
    Option.match({
      onNone: () => text("title"),
      onSome: ({ settings }) => verbatim(settings.name),
    }),
  );
