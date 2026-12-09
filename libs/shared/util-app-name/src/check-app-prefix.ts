import { Rules } from "@alchemy.run/cloudflare";
import { Secret } from "@alchemy.run/fly";
import { Secret as GitHubSecret, Variable as GitHubVariable } from "@alchemy.run/github";
import { Stack, isResourceOfType } from "alchemy";
import { Array as Arr, Effect, Match, Option, pipe, Record, Schema, String as Str } from "effect";

import { prefixesOf } from "./app-name.ts";

/** @hime5 util-app-name.check-app-prefix.prefixes */
type Prefixes = Readonly<{ name: string; prefix: string; envPrefix: string }>;

/** @hime5 util-app-name.check-app-prefix.named-resource */
type NamedResource = Readonly<{ FQN: string; Props: unknown }>;

const decodeNamed = Schema.decodeUnknownOption(Schema.Struct({ name: Schema.String }));

const isFlySecret = (resource: unknown): boolean => isResourceOfType(resource, Secret.Type);

const isGitHubActionsName = (resource: unknown): boolean =>
  isResourceOfType(resource, GitHubSecret.Type) || isResourceOfType(resource, GitHubVariable.Type);

const prefixOf = (prefixes: Prefixes, resource: unknown): Option.Option<string> =>
  Match.value(resource).pipe(
    Match.when(isGitHubActionsName, () => Option.none()),
    Match.when(Rules.isList, () => Option.some(prefixes.envPrefix)),
    Match.when(isFlySecret, () => Option.some(prefixes.envPrefix)),
    Match.orElse(() => Option.some(prefixes.prefix)),
  );

const describeUnprefixed = (prefixes: Prefixes, resource: NamedResource): readonly string[] =>
  Option.all([decodeNamed(resource.Props), prefixOf(prefixes, resource)]).pipe(
    Option.filter(([props, prefix]) => !pipe(props.name, Str.startsWith(prefix))),
    Option.map(([props]) => props),
    Option.map((props) => `${resource.FQN}: ${props.name}`),
    Option.toArray,
  );

const unprefixedStack = (prefixes: Prefixes, stackName: string): readonly string[] =>
  Arr.filter(
    [`Stack: ${stackName}`],
    () => stackName !== prefixes.name && !pipe(stackName, Str.startsWith(prefixes.prefix)),
  );

const offendersOf = (prefixes: Prefixes): Effect.Effect<readonly string[], never, Stack> =>
  Effect.gen(function* offenders() {
    const stack = yield* Stack;
    return [
      ...unprefixedStack(prefixes, stack.name),
      ...pipe(
        Record.values(stack.resources),
        Arr.flatMap((resource) => describeUnprefixed(prefixes, resource)),
      ),
    ];
  });

export const checkAppPrefix = (name: string): Effect.Effect<readonly string[], never, Stack> => {
  const prefixes: Prefixes = { name, ...prefixesOf(name) };
  return Effect.flatMap(offendersOf(prefixes), (offenders) =>
    Arr.match(offenders, {
      onEmpty: () => Effect.succeed(offenders),
      onNonEmpty: (found) =>
        Effect.die(
          new Error(
            `Alchemy のスタック名は "${name}" か "${prefixes.prefix}" で始まる名前、リソース名は "${prefixes.prefix}"（Rules.List と Fly.Secret は "${prefixes.envPrefix}"、GitHub の Secret と Variable は対象外）で始める: ${Arr.join(found, ", ")}`,
          ),
        ),
    }),
  );
};
