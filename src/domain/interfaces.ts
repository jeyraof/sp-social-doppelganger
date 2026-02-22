import type {
  FetchResult,
  NormalizedPost,
  ProviderType,
  SocialPlatform,
  SourceAccount,
  TargetAccount,
} from "./types.js";

export interface SourceFetcher {
  readonly platform: SocialPlatform;
  readonly providerType: ProviderType;
  fetchLatest(source: SourceAccount, cursor: string | null): Promise<FetchResult>;
}

export interface Publisher {
  publish(target: TargetAccount, post: NormalizedPost): Promise<{ publishedId: string }>;
}

export interface Deduplicator {
  has(key: string): boolean;
  add(key: string): void;
}

export interface CursorStore {
  get(accountKey: string): string | null;
  set(accountKey: string, cursor: string | null): void;
}
