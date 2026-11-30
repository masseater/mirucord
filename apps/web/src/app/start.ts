import {
  requestSpan,
  serverFnSpan,
} from "@r_masseater/masseater-utils/workers-tracing/tanstack-start";
import { createStart } from "@tanstack/react-start";

export const startInstance = createStart(() => ({
  requestMiddleware: [requestSpan],
  functionMiddleware: [serverFnSpan],
}));
