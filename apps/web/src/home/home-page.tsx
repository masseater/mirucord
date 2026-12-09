import { Array, pipe } from "effect";
import type { ReactNode } from "react";

import { ChannelScene } from "#/chat-scene";

import { ClientFrame } from "./client/index.ts";
import { Hero } from "./hero/index.ts";
import { SCENES } from "./scenes.ts";

export const HomePage = (): ReactNode => (
  <ClientFrame>
    <Hero />
    {pipe(
      SCENES,
      Array.map((scene) => <ChannelScene key={scene.channel.id} scene={scene} />),
    )}
  </ClientFrame>
);
