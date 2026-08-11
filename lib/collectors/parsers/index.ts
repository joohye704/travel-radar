import type { SourceParser } from "./shared";
import { parseCaac, parseChinaNia, parseShanghaiFestivals } from "./cn";
import { parseJmaCyclone, parseJmaQuake, parseJmaWarning, parseJntoEvents, parseJrEast } from "./jp";
import { parseTatEvents, parseTatNews, parseTmdWarning } from "./th";
import { parseCwaQuake, parseCwaTyphoon, parseTaiwanNiaNews, parseTaiwanTourismEvents } from "./tw";

export const SOURCE_PARSERS = {
  "jp-jma-cyclone": parseJmaCyclone,
  "jp-jma-warning": parseJmaWarning,
  "jp-jma-quake": parseJmaQuake,
  "jp-jr-east": parseJrEast,
  "jp-jnto-events": parseJntoEvents,
  "tw-cwa-typhoon": parseCwaTyphoon,
  "tw-cwa-quake": parseCwaQuake,
  "tw-tourism-events": parseTaiwanTourismEvents,
  "tw-nia-news": parseTaiwanNiaNews,
  "th-tmd-warning": parseTmdWarning,
  "th-tat-events": parseTatEvents,
  "th-tat-news": parseTatNews,
  "cn-nia": parseChinaNia,
  "cn-caac": parseCaac,
  "cn-shanghai-festivals": parseShanghaiFestivals,
} as const satisfies Record<string, SourceParser>;

export function parserFor(sourceId: string): SourceParser {
  const parser = SOURCE_PARSERS[sourceId as keyof typeof SOURCE_PARSERS];
  if (!parser) throw new Error(`No parser configured for source: ${sourceId}`);
  return parser;
}
