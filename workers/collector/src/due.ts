export type SchedulableSource = {
  id: string;
  active: boolean;
  check_interval: number;
  last_checked_at: string | null;
  fail_count: number;
};

export function isSourceDue(source: SchedulableSource, now: Date): boolean {
  if (!source.active) return false;
  if (!source.last_checked_at) return true;
  const lastChecked = new Date(source.last_checked_at).getTime();
  if (Number.isNaN(lastChecked)) return true;
  return lastChecked + source.check_interval * 60_000 <= now.getTime();
}

export function dueSources(sources: readonly SchedulableSource[], now: Date): SchedulableSource[] {
  return sources.filter((source) => isSourceDue(source, now));
}
