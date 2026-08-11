import type {
  CollectionResult,
  CollectorContext,
  CollectorHandler,
  CollectorSource,
  CollectorType,
} from "./types";

export type CollectorDispatcher = {
  collect: (
    source: CollectorSource,
    context?: CollectorContext,
  ) => Promise<CollectionResult>;
  has: (type: CollectorType) => boolean;
};

export function createCollectorDispatcher(
  handlers: readonly CollectorHandler[],
): CollectorDispatcher {
  const handlerByType = new Map<CollectorType, CollectorHandler>();

  for (const handler of handlers) {
    if (handlerByType.has(handler.type)) {
      throw new Error(`Duplicate collector handler: ${handler.type}`);
    }

    handlerByType.set(handler.type, handler);
  }

  return {
    has(type) {
      return handlerByType.has(type);
    },

    async collect(source, context = {}) {
      const checkedAt = (context.now ?? (() => new Date()))().toISOString();
      const handler = handlerByType.get(source.collectorType);

      try {
        if (!handler) {
          throw new Error(
            `Collector handler is not registered: ${source.collectorType}`,
          );
        }

        const payload = await handler.fetch({
          source,
          fetcher: context.fetcher ?? ((url, init) => globalThis.fetch(url, init)),
          signal: context.signal,
          variables: context.variables,
        });
        const items = await handler.parse({
          source,
          payload,
          fetcher: context.fetcher ?? ((url, init) => globalThis.fetch(url, init)),
          signal: context.signal,
        });

        return {
          ok: true,
          sourceId: source.id,
          collectorType: source.collectorType,
          items,
          sourceUpdate: {
            lastCheckedAt: checkedAt,
            lastSuccessAt: checkedAt,
            failCount: 0,
            lastError: null,
          },
        };
      } catch (error) {
        const message = getErrorMessage(error);

        return {
          ok: false,
          sourceId: source.id,
          collectorType: source.collectorType,
          items: [],
          error: message,
          sourceUpdate: {
            lastCheckedAt: checkedAt,
            failCount: source.failCount + 1,
            lastError: message,
          },
        };
      }
    },
  };
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return typeof error === "string" ? error : "Unknown collector error";
}
