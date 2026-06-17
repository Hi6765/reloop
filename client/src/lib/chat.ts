export interface ChatMessage {
  id: string;
  fromId: string;
  fromName: string;
  fromColor: string;
  text?: string;
  reaction?: string;
  throwItem?: { emoji: string; targetId: string; targetName: string };
  timestamp: number;
}

export interface FlyingEmojiItem {
  id: string;
  emoji: string;
  fromName: string;
  targetName: string;
  isTarget: boolean;
}
