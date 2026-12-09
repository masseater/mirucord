import { repositoryConfig } from "@r_masseater/msch/config";
import { defineConfig } from "vite-plus";

export default defineConfig({
  ...(await repositoryConfig({
    root: import.meta.dirname,
    usage: { endpoint: "https://telemetry.masseater.dev" },
    fallow: {
      production: true,
      ignoreDependencies: ["@effect/language-service", "@r_masseater/workers-tracing"],
      duplicates: { ignore: ["**/generated/**"] },
      health: { ignore: ["**/generated/**"] },
      framework: [
        {
          name: "tanstack-start",
          enablers: ["@tanstack/react-start"],
          entryPointRole: "runtime",
          entryPoints: [
            "src/app/{router,start,client,server}.{ts,tsx}",
            "src/app/routes/**/*.{ts,tsx}",
          ],
          alwaysUsed: ["src/app/routeTree.gen.ts"],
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
      commit: "ff191de7d903788eceaf516a514ae7d3b56b924a",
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
      commit: "5e95aaebb84541742686e56352b7569acf4306f1",
      skills: ["feature-sliced-design"],
    },
    "GoogleChrome/modern-web-guidance": {
      commit: "9eb7c2884b645e85d6da1731fcaa96f5146f01a6",
      root: "skills",
      skills: ["modern-web-guidance"],
    },
    "mkosir/typescript-style-guide": {
      commit: "170074a0df9b07f4a4a78e3596ec1edf06a14da7",
      root: "skills",
      skills: ["typescript-discriminated-unions", "typescript-variables"],
    },
    "obra/superpowers": {
      commit: "22f0b463e7a5e579904dd6211a520321035526f7",
      root: "skills",
      skills: ["systematic-debugging", "verification-before-completion"],
    },
    "philtzjp/skills": {
      commit: "c564444ab816e9f1eb69f6625831ceb3a4bcadad",
      root: ".agents/skills",
      skills: [
        "analytics",
        "db",
        "e2etest",
        "errorpage",
        "japanese",
        "knowledge-elicitation",
        "m4l-project",
      ],
    },
    "shadcn-ui/ui": {
      commit: "c1ead5c92572ce6e95dc7bb3221feaf2b3aa59a7",
      root: "skills",
      skills: ["shadcn"],
    },
  },
  msch: {},
});
