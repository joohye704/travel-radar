import { SourcesDashboard } from "@/components/sources-dashboard";
import { loadSourceOperations } from "@/lib/sources/server";

export const dynamic = "force-dynamic";

export default async function SourcesPage() {
  const data = await loadSourceOperations();
  return <SourcesDashboard {...data} />;
}
