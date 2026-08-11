import type { CollectorSource, CollectorType } from "../types";

export type SourcePriority = "A" | "B";

export type TravelRadarSource = CollectorSource & {
  databaseId: string;
  checkInterval: number;
  priority: SourcePriority;
  fetchUrl?: string;
  fetchUrls?: readonly string[];
};

type SourceSeed = Omit<TravelRadarSource, "databaseId" | "failCount">;

const DATABASE_IDS: Record<string, string> = {
  "jp-jma-cyclone": "10000000-0000-4000-8000-000000000001",
  "jp-jma-warning": "10000000-0000-4000-8000-000000000002",
  "jp-jma-quake": "10000000-0000-4000-8000-000000000003",
  "jp-jr-east": "10000000-0000-4000-8000-000000000004",
  "jp-jnto-events": "10000000-0000-4000-8000-000000000005",
  "tw-cwa-typhoon": "10000000-0000-4000-8000-000000000006",
  "tw-cwa-quake": "10000000-0000-4000-8000-000000000007",
  "tw-tourism-events": "10000000-0000-4000-8000-000000000008",
  "tw-nia-news": "10000000-0000-4000-8000-000000000009",
  "th-tmd-warning": "10000000-0000-4000-8000-000000000010",
  "th-tat-events": "10000000-0000-4000-8000-000000000011",
  "th-tat-news": "10000000-0000-4000-8000-000000000012",
  "cn-nia": "10000000-0000-4000-8000-000000000013",
  "cn-caac": "10000000-0000-4000-8000-000000000014",
  "cn-shanghai-festivals": "10000000-0000-4000-8000-000000000015",
};

const source = (value: SourceSeed): TravelRadarSource => ({
  ...value,
  databaseId: DATABASE_IDS[value.id],
  failCount: 0,
  headers: {
    Accept: "text/html,application/json;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
    "User-Agent": "Mozilla/5.0 (compatible; TravelRadar/0.2; +official travel information monitor)",
    ...value.headers,
  },
});

export const TRAVEL_RADAR_SOURCES = [
  source({
    id: "jp-jma-cyclone",
    name: "JMA 태풍",
    country: "JP",
    category: "weather",
    url: "https://www.data.jma.go.jp/multi/cyclone/",
    fetchUrls: Array.from(
      { length: 6 },
      (_, index) => `https://www.data.jma.go.jp/multi/data/VPTW60/${index + 60}_en.json`,
    ),
    collectorType: "LIST",
    checkInterval: 15,
    priority: "A",
  }),
  source({ id: "jp-jma-warning", name: "JMA 경보", country: "JP", category: "weather", url: "https://www.jma.go.jp/bosai/map.html", fetchUrls: ["https://www.jma.go.jp/bosai/warning/data/warning/map.json", "https://www.jma.go.jp/bosai/common/const/area.json"], collectorType: "STATE", checkInterval: 15, priority: "A" }),
  source({ id: "jp-jma-quake", name: "JMA 지진", country: "JP", category: "disaster", url: "https://www.data.jma.go.jp/multi/quake/", fetchUrl: "https://www.jma.go.jp/bosai/quake/data/list.json", collectorType: "LIST", checkInterval: 15, priority: "A" }),
  source({ id: "jp-jr-east", name: "JR East", country: "JP", category: "transport", url: "https://traininfo.jreast.co.jp/train_info/e/", fetchUrls: ["https://traininfo.jreast.co.jp/train_info/e/kanto.aspx", "https://traininfo.jreast.co.jp/train_info/e/tohoku.aspx", "https://traininfo.jreast.co.jp/train_info/e/shinetsu.aspx", "https://traininfo.jreast.co.jp/train_info/e/chyokyori.aspx", "https://traininfo.jreast.co.jp/train_info/e/shinkansen.aspx"], collectorType: "STATE", checkInterval: 15, priority: "A" }),
  source({ id: "jp-jnto-events", name: "JNTO Events", country: "JP", category: "festival", url: "https://www.japan.travel/en/see-and-do/festivals-and-events/", fetchUrl: "https://www.japan.travel/en/things-to-do/attraction/seasonal-event/", collectorType: "EVENT_LIST", checkInterval: 60, priority: "B" }),
  source({ id: "tw-cwa-typhoon", name: "CWA 태풍", country: "TW", category: "weather", url: "https://www.cwa.gov.tw/V8/E/P/Typhoon/", fetchUrl: "https://opendata.cwa.gov.tw/api/v1/rest/datastore/W-C0034-001", config: { authorizationEnv: "CWA_API_KEY" }, collectorType: "STATE", checkInterval: 15, priority: "A" }),
  source({ id: "tw-cwa-quake", name: "CWA 지진", country: "TW", category: "disaster", url: "https://scweb.cwa.gov.tw/en-us/earthquake/data", fetchUrl: "https://opendata.cwa.gov.tw/api/v1/rest/datastore/E-A0015-002", config: { authorizationEnv: "CWA_API_KEY" }, collectorType: "LIST", checkInterval: 15, priority: "A" }),
  source({ id: "tw-tourism-events", name: "Taiwan Tourism Events", country: "TW", category: "festival", url: "https://eng.taiwan.net.tw/m1.aspx?sNo=0002019", collectorType: "EVENT_LIST", checkInterval: 60, priority: "B" }),
  source({ id: "tw-nia-news", name: "Taiwan NIA News", country: "TW", category: "entry", url: "https://www.immigration.gov.tw/5475/5478/141457/142068/", collectorType: "LIST", checkInterval: 60, priority: "A" }),
  source({ id: "th-tmd-warning", name: "TMD Warning", country: "TH", category: "weather", url: "https://www.tmd.go.th/en/warning-and-events/warning-storm", collectorType: "LIST", checkInterval: 15, priority: "A" }),
  source({ id: "th-tat-events", name: "TAT Events", country: "TH", category: "festival", url: "https://www.tourismthailand.org/Search-result/event", fetchUrl: "https://www.tatnews.org/category/thailand-events-festivals/feed/", collectorType: "EVENT_LIST", checkInterval: 60, priority: "B" }),
  source({ id: "th-tat-news", name: "TAT News", country: "TH", category: "tourism", url: "https://www.tat.or.th/en/public-relations/news-activities", collectorType: "LIST", checkInterval: 60, priority: "B" }),
  source({ id: "cn-nia", name: "China NIA", country: "CN", category: "entry", url: "https://en.nia.gov.cn/n147418/n147463/index.html", collectorType: "LIST", checkInterval: 30, priority: "A" }),
  source({ id: "cn-caac", name: "CAAC", country: "CN", category: "aviation", url: "https://www.caac.gov.cn/English/", collectorType: "LIST", checkInterval: 30, priority: "A" }),
  source({ id: "cn-shanghai-festivals", name: "Shanghai Festivals", country: "CN", category: "festival", url: "https://english.shanghai.gov.cn/en-FestivalsCelebrations/", collectorType: "EVENT_LIST", checkInterval: 60, priority: "B" }),
] as const satisfies readonly TravelRadarSource[];

export const sourceById = new Map<string, TravelRadarSource>(
  TRAVEL_RADAR_SOURCES.map((item) => [item.id, item]),
);

export const sourceIdsByCollectorType = (collectorType: CollectorType) =>
  TRAVEL_RADAR_SOURCES.filter((item) => item.collectorType === collectorType).map(
    (item) => item.id,
  );
