import type { SourceFetcher } from "../../domain/interfaces.js";
import type { FetchResult, ProviderType, SocialPlatform, SourceAccount } from "../../domain/types.js";
import { HttpClient } from "./httpClient.js";
import { parseCsvList, shortenError, uniqueList } from "./endpointPool.js";
import { getNewestPostId, stripHtml, takeSinceCursor } from "./parsers.js";

interface TruthLookupResponse {
  id: string;
  acct: string;
}

interface TruthStatus {
  id: string;
  content: string;
  created_at: string;
  url?: string;
  media_attachments?: Array<{ url?: string }>;
}

export class TruthOfficialApiProvider implements SourceFetcher {
  public readonly platform: SocialPlatform = "truthsocial";
  public readonly providerType: ProviderType = "official_api";
  private readonly http: HttpClient;

  constructor(private readonly env: NodeJS.ProcessEnv) {
    this.http = new HttpClient("sp-social-doppelganger/truth-official-api");
  }

  private getBaseUrls(): string[] {
    const envList = parseCsvList(this.env.TRUTHSOCIAL_API_BASE_URLS);
    if (envList.length > 0) {
      return uniqueList(envList);
    }

    const single = this.env.TRUTHSOCIAL_API_BASE_URL;
    if (single) {
      return [single];
    }

    return ["https://truthsocial.com"];
  }

  async fetchLatest(source: SourceAccount, cursor: string | null): Promise<FetchResult> {
    const token = this.env.TRUTHSOCIAL_API_TOKEN;
    const headers = token ? { Authorization: `Bearer ${token}` } : undefined;
    const limit = Number(this.env.SYNC_MAX_POSTS_PER_RUN ?? 20);
    const failures: string[] = [];

    for (const baseUrl of this.getBaseUrls()) {
      const normalizedBase = baseUrl.replace(/\/$/, "");
      try {
        const lookupUrl = `${normalizedBase}/api/v1/accounts/lookup?acct=${encodeURIComponent(source.handle)}`;
        const account = await this.http.getJson<TruthLookupResponse>(lookupUrl, { headers });

        if (!account?.id) {
          throw new Error(`Truth Social account lookup failed for ${source.handle}`);
        }

        const statusesUrl = `${normalizedBase}/api/v1/accounts/${account.id}/statuses?limit=${limit}&exclude_replies=true`;
        const statuses = await this.http.getJson<TruthStatus[]>(statusesUrl, { headers });

        const posts = (statuses ?? []).map((status) => ({
          externalPostId: status.id,
          authorHandle: source.handle,
          text: stripHtml(status.content),
          mediaUrls: (status.media_attachments ?? []).map((media) => media.url).filter((v): v is string => Boolean(v)),
          postedAt: new Date(status.created_at ?? Date.now()).toISOString(),
          sourceUrl: status.url ?? `${normalizedBase}/@${source.handle}/${status.id}`,
        }));

        const latest = takeSinceCursor(posts, cursor).slice(0, limit);

        return {
          posts: latest,
          nextCursor: getNewestPostId(posts, cursor),
          usedProvider: this.providerType,
        };
      } catch (error) {
        failures.push(`${baseUrl}: ${shortenError(error)}`);
      }
    }

    throw new Error(`Truth Social official API endpoints failed. ${failures.join(" | ")}`);
  }
}
