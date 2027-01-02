import { Array as Arr, pipe } from "effect";

import type { ConnectionKey, LinkedChoice } from "#/contract/index.ts";

export const connectionKeyOf = ({ type, name }: ConnectionKey): string => `${type}/${name}`;

export const publishedKeysOf = (choices: readonly LinkedChoice[]): readonly string[] =>
  pipe(
    choices,
    Arr.filter(({ published }) => published),
    Arr.map(connectionKeyOf),
  );

export const toggledKeys =
  (key: string) =>
  (selected: readonly string[]): readonly string[] => {
    if (Arr.contains(selected, key)) {
      return pipe(
        selected,
        Arr.filter((kept) => kept !== key),
      );
    }
    return Arr.append(selected, key);
  };

export const chosenConnections =
  (choices: readonly LinkedChoice[]) =>
  (selected: readonly string[]): readonly ConnectionKey[] =>
    pipe(
      choices,
      Arr.filter((choice) => Arr.contains(selected, connectionKeyOf(choice))),
      Arr.map(({ type, name }) => ({ type, name })),
    );
