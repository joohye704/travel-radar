export { createCollectorDispatcher } from "./dispatcher";
export type { CollectorDispatcher } from "./dispatcher";
export { defineCollector, fetchText } from "./http";
export {
  deduplicationKey,
  fingerprintFor,
  hasMeaningfulChange,
  isUrgent,
  statusFor,
  type RadarItemStatus,
} from "./persistence";
export {
  collectSource,
  sourceById,
  sourceIdsByCollectorType,
  travelRadarCollector,
  TRAVEL_RADAR_SOURCES,
  type SourcePriority,
  type TravelRadarSource,
} from "./sources";
export {
  COLLECTOR_TYPES,
  type CollectedItem,
  type CollectionFailure,
  type CollectionResult,
  type CollectionSuccess,
  type CollectorContext,
  type CollectorFetchInput,
  type CollectorFetcher,
  type CollectorHandler,
  type CollectorParseInput,
  type CollectorPayload,
  type CollectorSource,
  type CollectorType,
  type SourceCollectionUpdate,
} from "./types";
