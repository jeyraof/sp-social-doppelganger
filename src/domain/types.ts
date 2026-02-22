export type SocialPlatform = "x" | "truthsocial" | "bluesky";

export type ProviderType = "public_proxy" | "official_api";

export interface SourceAccount {
  platform: SocialPlatform;
  handle: string;
  enabled: boolean;
  providers: ProviderType[];
}

export interface TargetAccount {
  spAccountId: string;
  credentialRef: string;
}

export interface AccountMapping {
  source: SourceAccount;
  target: TargetAccount;
}

export interface AccountsConfig {
  mappings: AccountMapping[];
}

export interface NormalizedPost {
  externalPostId: string;
  authorHandle: string;
  text: string;
  mediaUrls: string[];
  postedAt: string;
  sourceUrl: string;
}

export interface FetchResult {
  posts: NormalizedPost[];
  nextCursor: string | null;
  usedProvider: ProviderType;
}

export interface SyncState {
  lastCursor: string | null;
  lastSuccessAt: string | null;
  lastError: string | null;
}

export interface TargetCredentials {
  accessToken: string;
  refreshToken: string;
}
