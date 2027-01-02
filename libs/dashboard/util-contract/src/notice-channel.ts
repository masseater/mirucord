import { isChannelReadable } from "./guild.ts";
import type { SettingsChannelSchema } from "./guild.ts";

type SettingsChannel = typeof SettingsChannelSchema.Type;

/** @hime5 dashboard-contract.notice-channel.notice-kinds */
const NOTICE_KINDS: ReadonlySet<SettingsChannel["kind"]> = new Set(["text", "announcement"]);

export const isNoticeCandidate = ({
  kind,
  ingest,
  botPost,
}: Pick<SettingsChannel, "kind" | "ingest" | "botPost">): boolean =>
  NOTICE_KINDS.has(kind) && isChannelReadable({ ingest }) && botPost === "allowed";
