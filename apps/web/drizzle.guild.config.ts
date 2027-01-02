import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  driver: "durable-sqlite",
  schema: "./src/guild-message/**/*.schema.ts",
  out: "./src/guild-message/generated",
});
