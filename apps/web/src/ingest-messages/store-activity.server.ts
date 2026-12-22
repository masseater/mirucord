import type { isGuildJob } from "@repo/ingest-util-gateway-contract";
import { Effect } from "effect";

import type { Database } from "#/db/index.server";
import { guildStore } from "#/guild-message/index.server";

import { whenConsented } from "./consented.server.ts";

type ReactionsJob = Extract<Parameters<typeof isGuildJob>[0], { readonly kind: "reactions" }>;
type VoiceJob = Extract<Parameters<typeof isGuildJob>[0], { readonly kind: "voice" }>;
type VoiceSnapshotJob = Extract<
  Parameters<typeof isGuildJob>[0],
  { readonly kind: "voiceSnapshot" }
>;

const logged = ({
  guildId,
  label,
  counts,
}: Readonly<{
  guildId: string;
  label: string;
  counts: Readonly<Record<string, number>>;
}>): Effect.Effect<void> => Effect.logInfo(label).pipe(Effect.annotateLogs({ guildId, ...counts }));

const storeActivity = ({
  guildId,
  label,
  counts,
  save,
}: Readonly<{
  guildId: string;
  label: string;
  counts: Readonly<Record<string, number>>;
  save: () => Promise<unknown>;
}>): Effect.Effect<void, never, Database> =>
  whenConsented(guildId)(() =>
    Effect.promise(save).pipe(Effect.andThen(logged({ guildId, label, counts }))),
  );

export const storeGatewayVoice = ({
  guildId,
  changes,
}: VoiceJob): Effect.Effect<void, never, Database> =>
  storeActivity({
    guildId,
    label: "Voice changes stored",
    counts: { changes: changes.length },
    save: () => guildStore(guildId).saveVoiceChanges(changes),
  });

export const storeVoiceSnapshot = ({
  guildId,
  at,
  present,
}: VoiceSnapshotJob): Effect.Effect<void, never, Database> =>
  storeActivity({
    guildId,
    label: "Voice snapshot stored",
    counts: { present: present.length },
    save: () => guildStore(guildId).saveVoiceSnapshot({ at, present }),
  });

export const storeGatewayReactions = ({
  guildId,
  changes,
}: ReactionsJob): Effect.Effect<void, never, Database> =>
  storeActivity({
    guildId,
    label: "Reactions stored",
    counts: { changes: changes.length },
    save: () => guildStore(guildId).saveReactions(changes),
  });
