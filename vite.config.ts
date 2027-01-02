import { defineConfig } from "@r_masseater/msch";

export default defineConfig({
  presets: {
    "usage-report": { endpoint: "https://telemetry.masseater.dev" },
  },
  dependencies: {
    "superfly/flyctl": {
      version: "0.5.44",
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
  run: { tasks: { "db-check-all": { command: "vp run -r db:check" } } },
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
      commit: "632f781b4a1f889050af7dbf70e83375135ba1ad",
      root: "skills",
      skills: ["cloudflare", "workers-best-practices"],
    },
    "feature-sliced/skills": {
      commit: "1907d6c538d36724c3b36489660b561ba2e2e2bb",
      skills: ["feature-sliced-design"],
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
  },
});
