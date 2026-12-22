import type { UserConfig } from "vite-plus";

type Tasks = NonNullable<NonNullable<UserConfig["run"]>["tasks"]>;

const ALCHEMY_TASKS = {
  deploy: { command: "alchemy deploy", cache: false },
  destroy: { command: "alchemy destroy", cache: false },
} satisfies Tasks;

export const alchemyTasks = (): typeof ALCHEMY_TASKS => ALCHEMY_TASKS;
