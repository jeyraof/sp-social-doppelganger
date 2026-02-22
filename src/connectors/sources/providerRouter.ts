import type { SourceFetcher } from "../../domain/interfaces.js";
import type { FetchResult, ProviderType, SourceAccount } from "../../domain/types.js";

type ProviderIndex = Map<string, SourceFetcher>;

function getProviderKey(platform: string, providerType: ProviderType): string {
  return `${platform}:${providerType}`;
}

export class SourceProviderRouter {
  private readonly index: ProviderIndex;

  constructor(providers: SourceFetcher[]) {
    this.index = new Map();
    for (const provider of providers) {
      this.index.set(getProviderKey(provider.platform, provider.providerType), provider);
    }
  }

  async fetchWithFallback(source: SourceAccount, cursor: string | null): Promise<FetchResult> {
    const errors: string[] = [];

    for (const providerType of source.providers) {
      const provider = this.index.get(getProviderKey(source.platform, providerType));
      if (!provider) {
        errors.push(`Missing provider for ${source.platform}/${providerType}`);
        continue;
      }

      try {
        const result = await provider.fetchLatest(source, cursor);
        return { ...result, usedProvider: providerType };
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown provider error";
        errors.push(`${source.platform}/${providerType}: ${message}`);
      }
    }

    throw new Error(`All providers failed for ${source.platform}:${source.handle}. ${errors.join(" | ")}`);
  }
}
