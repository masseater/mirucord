import { Option } from "effect";
import type { ReactNode } from "react";

import type { GuildSettings } from "#/dashboard/core/index.server";
import { Panel, PopButton } from "#/ui";

import { noticeChannels, readableChannels } from "./consent-draft.ts";
import { ConsentResultMessage } from "./consent-result-message.tsx";
import { NoticeChannelPicker } from "./notice-channel-picker.tsx";
import { ReadableChannelList } from "./readable-channel-list.tsx";
import { useConsentForm } from "./use-consent-form.ts";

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
