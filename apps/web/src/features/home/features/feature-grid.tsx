import type { ReactNode } from "react";

import { ChannelList } from "#/features/home/features/channel-list";
import { CipherList } from "#/features/home/features/cipher-list";
import { OperationChips } from "#/features/home/features/operation-chips";
import { EmbedStack } from "#/shared/chat-scene";
import type { EmbedItem } from "#/shared/chat-scene";

const ITEMS: readonly EmbedItem[] = [
  { accent: "border-lavender-deep", title: "書きこまない", body: <OperationChips /> },
  { accent: "border-mint", title: "あなたが読めるチャンネルだけ", body: <ChannelList /> },
  { accent: "border-pink-deep", title: "本文は暗号化", body: <CipherList /> },
];

export const FeatureGrid = (): ReactNode => <EmbedStack tag="ul" items={ITEMS} />;
