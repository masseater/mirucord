import { alchemyTasks } from "@repo/shared-util-app-name/run-tasks";
import { defineConfig } from "vite-plus";

export default defineConfig({
  run: {
    tasks: {
      ...alchemyTasks(),
      "deploy:production": {
        command: `[ -z "$FLY_API_TOKEN" ] || alchemy deploy --stage prod --yes --no-input`,
        cache: false,
      },
    },
  },
});
