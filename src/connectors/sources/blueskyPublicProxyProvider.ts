import type { SourceFetcher } from "../../domain/interfaces.js";
import type { FetchResult, ProviderType, SocialPlatform, SourceAccount } from "../../domain/types.js";
import { HttpClient } from "./httpClient.js";
import { parseCsvList, shortenError, uniqueList } from "./endpointPool.js";
import { getNewestPostId, takeSinceCursor } from "./parsers.js";

interface BlueskyFeedPost {
  uri: string;
  author?: { handle?: string };
  record?: { text?: string; createdAt?: string };
}

interface BlueskyFeedResponse {
  feed?: Array<{ post?: BlueskyFeedPost }>;
}

function getPostRkey(uri: string): string {
  return uri.split("/").at(-1) ?? uri;
}

export class BlueskyPublicProxyProvider implements SourceFetcher {
  public readonly platform: SocialPlatform = "bluesky";
  public readonly providerType: ProviderType = "public_proxy";
  private readonly http: HttpClient;

  constructor(private readonly env: NodeJS.ProcessEnv) {
    this.http = new HttpClient("sp-social-doppelganger/bluesky-public-proxy");
  }

  private getBaseUrls(): string[] {
    const envList = parseCsvList(this.env.BLUESKY_PUBLIC_API_BASE_URLS);
    if (envList.length > 0) {
      return uniqueList(envList);
    }

    const single = this.env.BLUESKY_PUBLIC_API_BASE_URL;
    if (single) {
      return [single];
    }

    return ["https://public.api.bsky.app/xrpc"];
  }

  async fetchLatest(source: SourceAccount, cursor: string | null): Promise<FetchResult> {
    const limit = Number(this.env.SYNC_MAX_POSTS_PER_RUN ?? 20);
    const failures: string[] = [];

    for (const baseUrl of this.getBaseUrls()) {
      const url = `${baseUrl.replace(/\/$/, "")}/app.bsky.feed.getAuthorFeed?actor=${encodeURIComponent(source.handle)}&limit=${limit}`;
      try {
        const response = await this.http.getJson<BlueskyFeedResponse>(url);
        const posts = (response.feed ?? [])
          .map((entry) => entry.post)
          .filter((post): post is BlueskyFeedPost => Boolean(post?.uri))
          .map((post) => {
            const rkey = getPostRkey(post.uri);
            const handle = post.author?.handle ?? source.handle;
            return {
              externalPostId: rkey,
              authorHandle: handle,
              text: post.record?.text ?? "",
              mediaUrls: [],
              postedAt: new Date(post.record?.createdAt ?? Date.now()).toISOString(),
              sourceUrl: `https://bsky.app/profile/${handle}/post/${rkey}`,
            };
          });

        const latest = takeSinceCursor(posts, cursor).slice(0, limit);
        return {
          posts: latest,
          nextCursor: getNewestPostId(posts, cursor),
          usedProvider: this.providerType,
        };
      } catch (error) {
        failures.push(`${url}: ${shortenError(error)}`);
      }
    }

    throw new Error(`Bluesky public API endpoints failed. ${failures.join(" | ")}`);
  }
}
