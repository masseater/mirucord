import { PermissionFlagsBits } from "discord-api-types/v10";
import { expect, it } from "vite-plus/test";

import { isGuildManager } from "./permissions.ts";

/** @hime5 web.test.shared.permissions.guild-manager.guild */
const GUILD = "100";
/** @hime5 web.test.shared.permissions.guild-manager.owner */
const OWNER = "200";
/** @hime5 web.test.shared.permissions.guild-manager.user */
const USER = "300";
/** @hime5 web.test.shared.permissions.guild-manager.manager-role */
const MANAGER_ROLE = "400";
/** @hime5 web.test.shared.permissions.guild-manager.nothing */
const NOTHING = "0";

/** @hime5 web.test.shared.permissions.guild-manager.role-permissions */
const rolePermissions = {
  [GUILD]: PermissionFlagsBits.ViewChannel.toString(),
  [MANAGER_ROLE]: PermissionFlagsBits.ManageGuild.toString(),
};

it("treats the owner as a manager", () => {
  expect(
    isGuildManager({
      guildId: GUILD,
      ownerId: OWNER,
      userId: OWNER,
      memberRoleIds: [],
      rolePermissions,
    }),
  ).toBe(true);
});

it("requires Manage Server or Administrator for other members", () => {
  const member = { guildId: GUILD, ownerId: OWNER, userId: USER, rolePermissions };

  expect(isGuildManager({ ...member, memberRoleIds: [MANAGER_ROLE] })).toBe(true);
  expect(isGuildManager({ ...member, memberRoleIds: [] })).toBe(false);
  expect(
    isGuildManager({ ...member, memberRoleIds: [], rolePermissions: { [GUILD]: NOTHING } }),
  ).toBe(false);
});
