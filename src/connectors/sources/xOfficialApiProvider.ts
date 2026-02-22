import type { SourceFetcher } from "../../domain/interfaces.js";
import type { FetchResult, ProviderType, SocialPlatform, SourceAccount } from "../../domain/types.js";
import { HttpClient } from "./httpClient.js";
import { getNewestPostId, takeSinceCursor } from "./parsers.js";

interface XUserLookupResponse {
  data?: {
    id: string;
    username: string;
  };
}

interface XTimelineResponse {
  data?: Array<{
    id: string;
    text: string;
    created_at?: string;
  }>;
}

export class XOfficialApiProvider implements SourceFetcher {
  public readonly platform: SocialPlatform = "x";
  public readonly providerType: ProviderType = "official_api";
  private readonly http: HttpClient;

  constructor(private readonly env: NodeJS.ProcessEnv) {
    this.http = new HttpClient("sp-social-doppelganger/x-official-api");
  }

  async fetchLatest(source: SourceAccount, cursor: string | null): Promise<FetchResult> {
    const bearerToken = this.env.X_API_BEARER_TOKEN;
    if (!bearerToken) {
      throw new Error("Missing X_API_BEARER_TOKEN");
    }

    const baseUrl = this.env.X_API_BASE_URL ?? "https://api.x.com/2";
    const authHeaders = {
      Authorization: `Bearer ${bearerToken}`,
    };

    const lookupUrl = `${baseUrl}/users/by/username/${encodeURIComponent(source.handle)}?user.fields=id,username`;
    const lookup = await this.http.getJson<XUserLookupResponse>(lookupUrl, { headers: authHeaders });
    if (!lookup.data?.id) {
      throw new Error(`X user lookup failed for ${source.handle}`);
    }

    const timelineUrl = `${baseUrl}/users/${lookup.data.id}/tweets?max_results=20&tweet.fields=created_at&exclude=replies,retweets`;
    const timeline = await this.http.getJson<XTimelineResponse>(timelineUrl, { headers: authHeaders });
    const posts = (timeline.data ?? []).map((tweet) => ({
      externalPostId: tweet.id,
      authorHandle: source.handle,
      text: tweet.text,
      mediaUrls: [],
      postedAt: new Date(tweet.created_at ?? Date.now()).toISOString(),
      sourceUrl: `https://x.com/${source.handle}/status/${tweet.id}`,
    }));

    const latest = takeSinceCursor(posts, cursor).slice(0, Number(this.env.SYNC_MAX_POSTS_PER_RUN ?? 20));

    return {
      posts: latest,
      nextCursor: getNewestPostId(posts, cursor),
      usedProvider: this.providerType,
    };
  }
}
