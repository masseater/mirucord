import type { ReactNode } from "react";

import { Captions } from "#/features/home/problem/captions";
import { CutIn } from "#/features/home/problem/cut-in";
import { Fragments } from "#/features/home/problem/fragments";
import { GatherCard } from "#/features/home/problem/gather-card";
import { SceneMiru } from "#/features/home/problem/scene-miru";

/** @hime5 web.features.home.problem.scatter-scene.found */
const FOUND = "みっけ";

export const ScatterScene = (): ReactNode => (
  <div className="scene-track mt-4">
    <div className="scene-stage grid gap-6 px-4">
      <Fragments />
      <Captions />
      <SceneMiru />
      <p
        aria-hidden="true"
        className="scene-count bg-butter-deep text-ink font-maru rounded-full px-4 py-1 text-lg font-black"
      >
        {FOUND}
      </p>
    </div>
    <CutIn />
    <GatherCard />
  </div>
);
