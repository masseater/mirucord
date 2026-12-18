import { repositoryConfig } from "@r_masseater/msch/config";
import { defineConfig } from "vite-plus";

export default defineConfig({
  ...(await repositoryConfig({
    root: import.meta.dirname,
    usage: { endpoint: "https://telemetry.masseater.dev" },
    tools: {
      "superfly/flyctl": {
        version: "0.4.123",
        bin: ["flyctl"],
        assets: {
          "linux-x64": "flyctl_{version}_Linux_x86_64.tar.gz",
          "linux-arm64": "flyctl_{version}_Linux_arm64.tar.gz",
          "darwin-x64": "flyctl_{version}_macOS_x86_64.tar.gz",
          "darwin-arm64": "flyctl_{version}_macOS_arm64.tar.gz",
          "win32-x64": "flyctl_{version}_Windows_x86_64.zip",
        },
      },
    },
    fallow: {
      production: true,
      ignoreDependencies: ["@effect/language-service"],
      duplicates: { ignore: ["**/generated/**"] },
      health: { ignore: ["**/generated/**"] },
      framework: [
        {
          name: "tanstack-start",
          enablers: ["@tanstack/react-start"],
          entryPointRole: "runtime",
          entryPoints: ["src/{router,start,client,server}.{ts,tsx}", "src/routes/**/*.{ts,tsx}"],
          alwaysUsed: ["src/routeTree.gen.ts"],
        },
        {
          name: "alchemy-entries",
          enablers: ["alchemy"],
          entryPoints: ["alchemy.run.ts", "alchemy.ci.ts", "*.worker.ts"],
        },
        {
          name: "cloudflare-durable-objects",
          enablers: ["alchemy"],
          usedClassMembers: [
            {
              extends: "TracedDurableObject",
              members: [
                "write",
                "stored",
                "idsInChannel",
                "idsBetween",
                "remove",
                "removeChannel",
                "clear",
                "channels",
                "count",
                "countByChannel",
                "candidates",
                "read",
                "eraseAuthor",
                "publish",
                "alarm",
              ],
            },
            {
              extends: "RelationStore",
              members: [
                "phraseNotes",
                "claimPhraseNotes",
                "savePhraseNotes",
                "releasePhraseNotes",
                "phraseSamples",
                "phraseStats",
                "phraseTally",
                "phraseExamples",
                "savePhraseStats",
                "phraseContexts",
                "unphrased",
                "writePhrases",
                "alarm",
              ],
            },
          ],
        },
        {
          name: "better-auth-cli",
          enablers: ["auth"],
          entryPoints: ["auth.config.ts"],
        },
        {
          name: "drizzle-kit-configs",
          enablers: ["drizzle-kit"],
          entryPoints: ["drizzle.*.config.ts"],
        },
      ],
      rules: { "coverage-gaps": "off" },
    },
    comments: {
      allow: [{ files: ["**/drizzle*/**/migration.sql"], text: "> statement-breakpoint" }],
    },
    run: {
      tasks: {
        "db-check-all": "vp run -r db:check",
      },
    },
  })),
  skills: {
    "artouc/stop-describe-ui": {
      commit: "251a859f6e40645030e1ae69fa4b501c851eac9c",
      root: "skills",
      skills: ["stop-describing-ui"],
    },
    "better-auth/skills": {
      commit: "20c9e88a5c007461a703f1c213572b073196113e",
      skills: [
        "better-auth-best-practices",
        "better-auth-security-best-practices",
        "email-and-password-best-practices",
      ],
    },
    "cloudflare/skills": {
      commit: "a1a43d22585ad23bc4e51dc45dd70be030315939",
      root: "skills",
      skills: ["cloudflare", "workers-best-practices"],
    },
    "Effect-TS/skills": {
      commit: "155c50c911f9c99c294ef8a4461981c5bbe6453e",
      root: "skills",
      skills: ["effect-ts"],
    },
    "elysiajs/skills": {
      commit: "1466d85aa4f2a0fec91f71311e65bbfa91aa7dc5",
      skills: ["elysiajs"],
    },
    "feature-sliced/skills": {
      commit: "0707f9e409bffaec0a1e8ae7ed7e629b03b981c0",
      skills: ["feature-sliced-design"],
    },
    "GoogleChrome/modern-web-guidance": {
      commit: "583b65a74d801452949eee62242c1e432b804b1e",
      root: "skills",
      skills: ["modern-web-guidance"],
    },
    "mkosir/typescript-style-guide": {
      commit: "170074a0df9b07f4a4a78e3596ec1edf06a14da7",
      root: "skills",
      skills: ["typescript-discriminated-unions", "typescript-variables"],
    },
    "obra/superpowers": {
      commit: "522986dabe61efd8bee711a6ffe30df679cf6195",
      root: "skills",
      skills: ["systematic-debugging", "verification-before-completion"],
    },
    "philtzjp/skills": {
      commit: "7d64caaaf4249db95c1813c5c889ed2d154e0761",
      root: ".agents/skills",
      skills: ["analytics", "db", "e2e", "errorpage", "japanese", "m4l-project"],
    },
    "shadcn-ui/ui": {
      commit: "c666d3cf934de461faf5ebfb24717cf06ab3bbd5",
      root: "skills",
      skills: ["shadcn"],
    },
  },
  msch: {},
});
