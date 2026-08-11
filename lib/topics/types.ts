export const TOPIC_WINDOW_HOURS = {
  weather: 72,
  disaster: 72,
  transport: 48,
  aviation: 48,
  entry: 24 * 30,
} as const;

export type TopicGroupingItem = {
  id: string;
  title: string;
  country: string;
  category: string;
  region?: string | null;
  publishedAt?: string | null;
  detectedAt: string;
  eventStart?: string | null;
  eventEnd?: string | null;
  displayTitle?: string | null;
  eventKey?: string | null;
  eventType?: string | null;
  details?: Record<string, string>;
};

export type TopicCandidate = {
  topicKey: string;
  country: string;
  category: string;
  normalizedEntity: string;
  region: string;
  timeWindow: string;
  title: string;
  firstDetectedAt: string;
  lastUpdatedAt: string;
  eventKey: string;
  eventType: string;
  details: Record<string, string>;
};

export type TopicGroupingResult = {
  topicId: string;
  topicKey: string;
  created: boolean;
};
