import { Array, pipe } from "effect";
import type { ReactNode } from "react";

import { SCENES } from "#/app/home/scenes";
import { ClientFrame } from "#/features/home/client";
import { Hero } from "#/features/home/hero";
import { ChannelScene } from "#/shared/chat-scene";

export const HomePage = (): ReactNode => (
  <ClientFrame>
    <Hero />
    {pipe(
      SCENES,
      Array.map((scene) => <ChannelScene key={scene.channel.id} scene={scene} />),
    )}
  </ClientFrame>
);
