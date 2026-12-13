import { BitField } from "@sapphire/bitfield";
import { OverwriteType, PermissionFlagsBits } from "discord-api-types/v10";
import type { APIOverwrite } from "discord-api-types/v10";
import { Array, Function, Option, pipe, Record } from "effect";

/** @hime5 web.shared.permissions.permissions.data-first-arity */
const DATA_FIRST_ARITY = 2;

export type Overwrite = Readonly<APIOverwrite>;

/** @hime5 web.shared.permissions.permissions.reader-context */
export type ReaderContext = Readonly<{
  guildId: string;
  ownerId: string;
  userId: string;
  memberRoleIds: readonly string[];
  rolePermissions: Readonly<Record<string, string>>;
}>;

/** @hime5 web.shared.permissions.permissions.permissions */
const Permissions = new BitField(PermissionFlagsBits);
/** @hime5 web.shared.permissions.permissions.read-history */
const READ_HISTORY = Permissions.union("ViewChannel", "ReadMessageHistory");
/** @hime5 web.shared.permissions.permissions.send */
const SEND = Permissions.union("ViewChannel", "SendMessages");
/** @hime5 web.shared.permissions.permissions.manage */
const MANAGE = Permissions.union("Administrator", "ManageGuild");

const applyOverwrite = (permissions: bigint, allow: bigint, deny: bigint): bigint =>
  Permissions.union(Permissions.difference(permissions, deny), allow);

const applyOne = (permissions: bigint, overwrite: Option.Option<Overwrite>): bigint =>
  Option.match(overwrite, {
    onNone: () => permissions,
    onSome: ({ allow, deny }) => applyOverwrite(permissions, BigInt(allow), BigInt(deny)),
  });

const basePermissions = (reader: ReaderContext): bigint =>
  Permissions.union(
    ...pipe(
      [reader.guildId, ...reader.memberRoleIds],
      Array.map((roleId) =>
        Record.get(reader.rolePermissions, roleId).pipe(
          Option.map(BigInt),
          Option.getOrElse(() => Permissions.zero),
        ),
      ),
    ),
  );

const channelPermissions = (reader: ReaderContext, overwrites: readonly Overwrite[]): bigint => {
  const afterEveryone = applyOne(
    basePermissions(reader),
    Array.findFirst(overwrites, ({ id }) => id === reader.guildId),
  );
  const roleOverwrites = pipe(
    overwrites,
    Array.filter(
      ({ id, type }) => type === OverwriteType.Role && reader.memberRoleIds.includes(id),
    ),
  );
  const allows = pipe(
    roleOverwrites,
    Array.map(({ allow }) => BigInt(allow)),
  );
  const denies = pipe(
    roleOverwrites,
    Array.map(({ deny }) => BigInt(deny)),
  );
  const afterRoles = applyOverwrite(
    afterEveryone,
    Permissions.union(...allows),
    Permissions.union(...denies),
  );
  return applyOne(
    afterRoles,
    Array.findFirst(
      overwrites,
      ({ id, type }) => type === OverwriteType.Member && id === reader.userId,
    ),
  );
};

const hasInChannel = (
  reader: ReaderContext,
  overwrites: readonly Overwrite[],
  required: bigint,
): boolean =>
  reader.userId === reader.ownerId ||
  Permissions.has(basePermissions(reader), "Administrator") ||
  Permissions.has(channelPermissions(reader, overwrites), required);

const channelCheck = (
  required: bigint,
): {
  (overwrites: readonly Overwrite[]): (reader: ReaderContext) => boolean;
  (reader: ReaderContext, overwrites: readonly Overwrite[]): boolean;
} =>
  Function.dual(
    DATA_FIRST_ARITY,
    (reader: ReaderContext, overwrites: readonly Overwrite[]): boolean =>
      hasInChannel(reader, overwrites, required),
  );

export const canReadHistory = channelCheck(READ_HISTORY);

export const canSendMessages = channelCheck(SEND);

export const isGuildManager = (reader: ReaderContext): boolean =>
  reader.userId === reader.ownerId || Permissions.any(basePermissions(reader), MANAGE);
