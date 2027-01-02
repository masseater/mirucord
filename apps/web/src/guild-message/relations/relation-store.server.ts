import type { isGuildJob } from "@repo/ingest-util-gateway-contract";
import { Array, Effect } from "effect";

import { erasedAuthorIds } from "#/guild-message/erased-authors.server.ts";
import type { InGuild } from "#/guild-message/guild-database.server.ts";
import { NoteStore } from "#/guild-message/message-store/index.server.ts";

import { memberLedger } from "./member-ledger.server.ts";
import type { MemberLookup, MemberWrite, StoredMember } from "./member-types.ts";
import { reactionLedger } from "./reaction-ledger.server.ts";
import type { ReactionLookup, ReactionPage } from "./reaction-ledger.server.ts";
import { voiceLedger } from "./voice-ledger.server.ts";
import type {
  VoiceChangeWrite,
  VoiceLookup,
  VoicePage,
  VoiceSnapshotWrite,
} from "./voice-types.ts";

type ReactionChange = Extract<
  Parameters<typeof isGuildJob>[0],
  { readonly kind: "reactions" }
>["changes"][number];

const withErased = <Success>(
  run: (erased: readonly string[]) => InGuild<Success>,
): InGuild<Success> => erasedAuthorIds.pipe(Effect.flatMap(run));

export abstract class RelationStore extends NoteStore {
  public saveMembers(request: MemberWrite): Promise<void> {
    return this.atomically(withErased((erased) => memberLedger.write(request, erased)));
  }

  public departMembers(userIds: readonly string[], now: number): Promise<void> {
    return this.inGuild(memberLedger.depart(userIds, now));
  }

  public readMembers(lookup: MemberLookup): Promise<readonly StoredMember[]> {
    return this.inGuild(withErased((erased) => memberLedger.read(lookup, erased)));
  }

  public saveVoiceChanges(changes: readonly VoiceChangeWrite[]): Promise<void> {
    return this.atomically(withErased((erased) => voiceLedger.change(changes, erased)));
  }

  public saveVoiceSnapshot(snapshot: VoiceSnapshotWrite): Promise<void> {
    return this.atomically(withErased((erased) => voiceLedger.snapshot(snapshot, erased)));
  }

  public readVoiceSessions(lookup: VoiceLookup): Promise<VoicePage> {
    return this.inGuild(withErased((erased) => voiceLedger.read(lookup, erased)));
  }

  public saveReactions(changes: readonly ReactionChange[]): Promise<void> {
    return this.atomically(withErased((erased) => reactionLedger.change(changes, erased)));
  }

  public readReactions(lookup: ReactionLookup): Promise<ReactionPage> {
    return this.inGuild(withErased((erased) => reactionLedger.read(lookup, erased)));
  }

  public keptUserIds(userIds: readonly string[]): Promise<readonly string[]> {
    return this.inGuild(withErased((erased) => Effect.succeed(Array.difference(userIds, erased))));
  }

  protected override removeIds(ids: readonly string[]): InGuild<void> {
    return reactionLedger.forgetMessages(ids).pipe(Effect.andThen(super.removeIds(ids)));
  }

  protected override removeChannelRows(channelId: string): InGuild<void> {
    return reactionLedger
      .forgetChannel(channelId)
      .pipe(Effect.andThen(super.removeChannelRows(channelId)));
  }

  protected override eraseAuthorRows(authorId: string): InGuild<void> {
    return Effect.all(
      [
        memberLedger.forget(authorId),
        voiceLedger.forget(authorId),
        reactionLedger.forget(authorId),
      ],
      { concurrency: 1, discard: true },
    ).pipe(Effect.andThen(super.eraseAuthorRows(authorId)));
  }
}
