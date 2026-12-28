import { Stack } from "@r_masseater/plover/ui";
import { Array as Arr, Option, Record as Rec, pipe } from "effect";

import { SignInAgain } from "#/auth/index.ts";
import { IconLine } from "#/ui/index.ts";
import type { Drawing, IconName, Label, Shown } from "#/ui/index.ts";

import { messages } from "./messages.ts";
import { RefreshButton } from "./refresh-button.ts";

/** @hime5 site.action.feedback.fix */
type Fix = "none" | "signIn" | "refresh";

/**
 * @stability experimental
 * @hime5 site.action.feedback.feedback
 */
export type Feedback = Readonly<{ icon: IconName; text: () => Label; fix: Fix }>;

/**
 * @stability experimental
 * @hime5 site.action.feedback.answers
 */
export type Answers = Readonly<Record<string, Feedback>>;

/** @hime5 site.action.feedback.failed-status */
export const FAILED = "failed";

/** @stability experimental */
export const failure = (text: () => Label): Feedback => ({ icon: "alert", text, fix: "none" });

/** @stability experimental */
export const outdated = (text: () => Label): Feedback => ({ icon: "alert", text, fix: "refresh" });

/** @stability experimental */
export const expired = (text: () => Label): Feedback => ({ icon: "alert", text, fix: "signIn" });

/** @stability experimental */
export const success = (text: () => Label): Feedback => ({ icon: "done", text, fix: "none" });

/**
 * @hime5 site.action.feedback.signed-out
 * @stability experimental
 */
export const SIGNED_OUT = expired(() => messages.text("signedOut"));

/**
 * @hime5 site.action.feedback.forbidden
 * @stability experimental
 */
export const FORBIDDEN = failure(() => messages.text("forbidden"));

const fixOf = <Msg>(html: Drawing<Msg>, fix: Fix): readonly Shown<Msg>[] =>
  ({
    none: () => [],
    signIn: () => [SignInAgain(html, { props: {} })],
    refresh: () => [RefreshButton(html, {})],
  })[fix]();

/** @stability experimental */
export const feedbackLine = <Msg>(html: Drawing<Msg>, { icon, text, fix }: Feedback): Shown<Msg> =>
  Stack(html.div, { gap: "sm", align: "start" }).children(
    IconLine(html, { icon, text: text() }),
    ...fixOf(html, fix),
  );

/** @stability experimental */
export const answerLines = <Msg>(
  html: Drawing<Msg>,
  answers: Answers,
  status: Option.Option<string>,
): readonly Shown<Msg>[] =>
  pipe(
    status,
    Option.flatMap((answered) => Rec.get(answers, answered)),
    Option.toArray,
    Arr.map((feedback) => html.div.attr("role", "alert").children(feedbackLine(html, feedback))),
  );
