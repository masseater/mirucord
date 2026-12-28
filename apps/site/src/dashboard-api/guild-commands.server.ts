import { tellDashboard } from "./ask-dashboard.server.ts";
import { DisconnectApp } from "./disconnect-app.ts";
import { EraseMessages } from "./erase-messages.ts";
import { PurgeChannel } from "./purge-channel.ts";
import { RevokeConsent } from "./revoke-consent.ts";
import { SaveConsent } from "./save-consent.ts";

/**
 * @hime5 site.dashboard-api.server.save-consent-live
 * @stability experimental
 */
export const SaveConsentLive = SaveConsent.toLayer((input) =>
  tellDashboard((dashboard, caller) => dashboard.consent(caller, input)),
);

/**
 * @hime5 site.dashboard-api.server.revoke-consent-live
 * @stability experimental
 */
export const RevokeConsentLive = RevokeConsent.toLayer(({ guildId }) =>
  tellDashboard((dashboard, caller) => dashboard.revoke(caller, guildId)),
);

/**
 * @hime5 site.dashboard-api.server.purge-channel-live
 * @stability experimental
 */
export const PurgeChannelLive = PurgeChannel.toLayer(({ guildId, channelId }) =>
  tellDashboard((dashboard, caller) => dashboard.purge(caller, { guildId, channelId })),
);

/**
 * @hime5 site.dashboard-api.server.erase-messages-live
 * @stability experimental
 */
export const EraseMessagesLive = EraseMessages.toLayer(({ guildId }) =>
  tellDashboard((dashboard, caller) => dashboard.eraseMessages(caller, guildId)),
);

/**
 * @hime5 site.dashboard-api.server.disconnect-app-live
 * @stability experimental
 */
export const DisconnectAppLive = DisconnectApp.toLayer(({ clientId }) =>
  tellDashboard((dashboard, caller) => dashboard.disconnect(caller, clientId)),
);
