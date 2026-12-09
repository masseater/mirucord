import { createFileRoute } from "@tanstack/react-router";

import { SignInPage } from "#/features/sign-in";

/** @hime5 web.app.routes.sign-in.route */
export const Route = createFileRoute("/sign-in")({ component: SignInPage });
