import type { RadarItemStatus } from "@/lib/collectors/persistence/fingerprint";

export type FeedItem = {
  id: string;
  title: string;
  url: string;
  publishedAt: string | null;
  detectedAt: string;
  status: RadarItemStatus;
  sourceName: string;
};

export type FeedTopic = {
  id: string;
  country: string;
  category: string;
  region: string | null;
  title: string;
  originalTitle: string;
  eventType: string;
  details: Record<string, string>;
  translationStatus: string;
  itemCount: number;
  lastUpdatedAt: string;
  isRead: boolean;
  isSaved: boolean;
  isIgnored: boolean;
  status: RadarItemStatus;
  items: FeedItem[];
};

export type FeedFilters = {
  country: string;
  category: string;
  unreadOnly: boolean;
  savedOnly: boolean;
};
