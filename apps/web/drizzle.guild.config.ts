import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  schema: "./src/shared/guild-message/model/*.schema.ts",
  out: "./drizzle-guild",
});
