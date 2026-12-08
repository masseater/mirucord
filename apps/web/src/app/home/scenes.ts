import { FAQ_SCENE } from "#/features/home/faq";
import { FEATURES_SCENE } from "#/features/home/features";
import { FLOW_SCENE } from "#/features/home/flow";
import { FORUM_SCENE } from "#/features/home/forum";
import { PROBLEM_SCENE } from "#/features/home/problem";
import { SAFETY_SCENE } from "#/features/home/safety";
import { STEPS_SCENE } from "#/features/home/steps";
import type { Scene } from "#/shared/chat-scene";

export const SCENES: readonly Scene[] = [
  PROBLEM_SCENE,
  FORUM_SCENE,
  FLOW_SCENE,
  FEATURES_SCENE,
  STEPS_SCENE,
  SAFETY_SCENE,
  FAQ_SCENE,
];
