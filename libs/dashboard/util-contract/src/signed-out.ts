import { Schema } from "effect";

/** @hime5 dashboard-contract.signed-out.signed-out */
export const SignedOutSchema = Schema.Struct({ status: Schema.Literal("signedOut") });

/** @hime5 dashboard-contract.signed-out.forbidden */
export const ForbiddenSchema = Schema.Struct({ status: Schema.Literal("forbidden") });
