import { applyD1Migrations } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { afterEach, beforeAll, beforeEach, vi } from "vite-plus/test";

const isD1Binding = (input: unknown): input is D1Database =>
  typeof input === "object" && input !== null && "prepare" in input && "batch" in input;

const stubMasterKey = (): void => {
  vi.spyOn(env.MASTER_KEY, "get").mockResolvedValue("master-key-for-tests");
};

beforeAll(() => {
  stubMasterKey();
  const binding: unknown = env.DB;
  if (!isD1Binding(binding)) {
    throw new TypeError("DB is not a D1 binding");
  }
  return applyD1Migrations(binding, env.TEST_MIGRATIONS);
});

beforeEach(stubMasterKey);

afterEach(() => {
  vi.restoreAllMocks();
});
