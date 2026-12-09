import { Option } from "effect";
import type { ReactNode } from "react";

import {
  noticeChannels,
  readableChannels,
} from "#/features/dashboard/guild-settings/model/consent-draft";
import { useConsentForm } from "#/features/dashboard/guild-settings/model/use-consent-form";
import { ConsentResultMessage } from "#/features/dashboard/guild-settings/ui/consent-result-message";
import { NoticeChannelPicker } from "#/features/dashboard/guild-settings/ui/notice-channel-picker";
import { ReadableChannelList } from "#/features/dashboard/guild-settings/ui/readable-channel-list";
import type { GuildSettings } from "#/shared/dashboard/index.server";
import { Panel } from "#/shared/ui/panel";
import { PopButton } from "#/shared/ui/pop-button";

/** @hime5 web.features.dashboard.guild-settings.ui.consent-form.submit */
const SUBMIT = "取り込みに同意する";

export const ConsentForm = ({ settings }: Readonly<{ settings: GuildSettings }>): ReactNode => {
  const { noticeChannelId, canSubmit, pickNotice, submit, mutation } = useConsentForm(settings);
  return (
    <Panel>
      <ReadableChannelList settings={settings} channels={readableChannels(settings)} />
      <NoticeChannelPicker
        channels={noticeChannels(settings)}
        value={noticeChannelId}
        onChoose={pickNotice}
      />
      <PopButton tone="primary" disabled={!canSubmit} onClick={submit}>
        {SUBMIT}
      </PopButton>
      <ConsentResultMessage
        status={mutation.status}
        result={Option.fromUndefinedOr(mutation.data)}
      />
    </Panel>
  );
};
