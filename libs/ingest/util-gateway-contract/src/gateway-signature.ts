import { DateTime, Result } from "effect";
import { Webhook } from "standardwebhooks";

/** @hime5 util-gateway-contract.gateway-signature.millis-per-second */
const MILLIS_PER_SECOND = 1000;

/** @hime5 util-gateway-contract.gateway-signature.signed-event */
export type SignedEvent = Readonly<{
  botToken: string;
  id: string;
  sentAt: DateTime.Utc;
  body: string;
}>;

/** @hime5 util-gateway-contract.gateway-signature.gateway-headers */
export type GatewayHeaders = Readonly<{
  "webhook-id": string;
  "webhook-timestamp": string;
  "webhook-signature": string;
}>;

const gatewayWebhook = (botToken: string): Webhook => new Webhook(botToken, { format: "raw" });

export const signGatewayEvent = ({ botToken, id, sentAt, body }: SignedEvent): GatewayHeaders => ({
  "webhook-id": id,
  "webhook-timestamp": String(Math.floor(DateTime.toEpochMillis(sentAt) / MILLIS_PER_SECOND)),
  "webhook-signature": gatewayWebhook(botToken).sign(id, DateTime.toDate(sentAt), body),
});

export const verifyGatewayEvent = ({
  botToken,
  body,
  headers,
}: Readonly<{
  botToken: string;
  body: string;
  headers: Readonly<Record<string, string>>;
}>): boolean => Result.isSuccess(Result.try(() => gatewayWebhook(botToken).verify(body, headers)));
