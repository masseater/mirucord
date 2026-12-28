import type { DashboardEntrypoint } from "@repo/dashboard-util-contract";

declare module "cloudflare:workers" {
  namespace Cloudflare {
    interface Env {
      readonly DASHBOARD: DashboardEntrypoint;
    }
  }
}
