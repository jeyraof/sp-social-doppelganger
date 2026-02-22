import type { Publisher, Deduplicator, CursorStore } from "../domain/interfaces.js";
import type { AccountMapping, NormalizedPost, ProviderType } from "../domain/types.js";
import { SourceProviderRouter } from "../connectors/sources/providerRouter.js";

function getAccountKey(mapping: AccountMapping): string {
  return `${mapping.source.platform}:${mapping.source.handle}`;
}

function getDedupeKey(mapping: AccountMapping, post: NormalizedPost): string {
  return `${mapping.source.platform}:${mapping.source.handle}:${post.externalPostId}`;
}

export interface SyncResult {
  accountKey: string;
  usedProvider: ProviderType;
  fetched: number;
  published: number;
  nextCursor: string | null;
}

export async function syncAccount(
  mapping: AccountMapping,
  router: SourceProviderRouter,
  publisher: Publisher,
  dedupe: Deduplicator,
  cursorStore: CursorStore,
): Promise<SyncResult> {
  const accountKey = getAccountKey(mapping);
  const cursor = cursorStore.get(accountKey);
  const fetchResult = await router.fetchWithFallback(mapping.source, cursor);

  let published = 0;
  for (const post of fetchResult.posts) {
    const dedupeKey = getDedupeKey(mapping, post);
    if (dedupe.has(dedupeKey)) {
      continue;
    }

    await publisher.publish(mapping.target, post);
    dedupe.add(dedupeKey);
    published += 1;
  }

  cursorStore.set(accountKey, fetchResult.nextCursor);

  return {
    accountKey,
    usedProvider: fetchResult.usedProvider,
    fetched: fetchResult.posts.length,
    published,
    nextCursor: fetchResult.nextCursor,
  };
}
