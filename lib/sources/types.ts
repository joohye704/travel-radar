export type OperationalSource = {
  id: string;
  collectorId: string;
  name: string;
  country: string;
  category: string;
  url: string;
  collectorType: string;
  checkInterval: number;
  priority: string;
  active: boolean;
  failCount: number;
  lastError: string | null;
  lastCheckedAt: string | null;
  lastSuccessAt: string | null;
  nextCheckAt: string | null;
  status: "healthy" | "error";
};

export type SourceSummary = {
  total: number;
  healthy: number;
  error: number;
  recentDetectedAt: string | null;
};

export type RunSourceResponse = {
  ok: boolean;
  message: string;
  inserted: number;
  updated: number;
};
