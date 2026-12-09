import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  schema: "./src/guild-message/*.schema.ts",
  out: "./drizzle-guild",
});
