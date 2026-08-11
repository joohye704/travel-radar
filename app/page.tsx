import { LiveFeed } from "@/components/live-feed";
import { loadLiveFeed } from "@/lib/feed/server";

export const dynamic = "force-dynamic";

export default async function Home() {
  const { topics, connected } = await loadLiveFeed();
  return <LiveFeed initialTopics={topics} connected={connected} />;
}
