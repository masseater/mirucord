import type { Scene } from "#/chat-scene";

import { FAQ_SCENE } from "./faq/index.ts";
import { FEATURES_SCENE } from "./features/index.ts";
import { FLOW_SCENE } from "./flow/index.ts";
import { FORUM_SCENE } from "./forum/index.ts";
import { PROBLEM_SCENE } from "./problem/index.ts";
import { SAFETY_SCENE } from "./safety/index.ts";
import { STEPS_SCENE } from "./steps/index.ts";

export const SCENES: readonly Scene[] = [
  PROBLEM_SCENE,
  FORUM_SCENE,
  FLOW_SCENE,
  FEATURES_SCENE,
  STEPS_SCENE,
  SAFETY_SCENE,
  FAQ_SCENE,
];
