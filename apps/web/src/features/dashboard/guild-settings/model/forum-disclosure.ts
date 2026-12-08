import { useAtom } from "@effect/atom-react";
import { Atom } from "effect/reactivity";
import { useCallback } from "react";

export type ForumDisclosure = Readonly<{ status: "closed" }> | Readonly<{ status: "open" }>;

const CLOSED: ForumDisclosure = { status: "closed" };
const OPEN: ForumDisclosure = { status: "open" };
const TOGGLED = { closed: OPEN, open: CLOSED } as const;

const forumDisclosureAtom = Atom.family((channelId: string) =>
  Atom.make<ForumDisclosure>(CLOSED).pipe(Atom.withLabel(`forum-disclosure:${channelId}`)),
);

export const forumPostsId = (channelId: string): string => `forum-posts-${channelId}`;

export const useForumDisclosure = (
  channelId: string,
): Readonly<{ disclosure: ForumDisclosure; toggle: () => void }> => {
  const [disclosure, setDisclosure] = useAtom(forumDisclosureAtom(channelId));
  const toggle = useCallback(() => {
    setDisclosure((current) => TOGGLED[current.status]);
  }, [setDisclosure]);
  return { disclosure, toggle };
};
