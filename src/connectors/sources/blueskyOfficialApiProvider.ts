import type { SourceFetcher } from "../../domain/interfaces.js";
import type { FetchResult, ProviderType, SocialPlatform, SourceAccount } from "../../domain/types.js";
import { HttpClient } from "./httpClient.js";
import { getNewestPostId, takeSinceCursor } from "./parsers.js";

interface BlueskySessionResponse {
  accessJwt?: string;
}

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

export class BlueskyOfficialApiProvider implements SourceFetcher {
  public readonly platform: SocialPlatform = "bluesky";
  public readonly providerType: ProviderType = "official_api";
  private readonly http: HttpClient;
  private accessToken: string | null = null;

  constructor(private readonly env: NodeJS.ProcessEnv) {
    this.http = new HttpClient("sp-social-doppelganger/bluesky-official-api");
  }

  private async getAccessToken(baseUrl: string): Promise<string> {
    if (this.accessToken) {
      return this.accessToken;
    }

    const identifier = this.env.BLUESKY_IDENTIFIER;
    const password = this.env.BLUESKY_APP_PASSWORD;
    if (!identifier || !password) {
      throw new Error("Missing BLUESKY_IDENTIFIER or BLUESKY_APP_PASSWORD");
    }

    const sessionUrl = `${baseUrl.replace(/\/$/, "")}/com.atproto.server.createSession`;
    const response = await fetch(sessionUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "sp-social-doppelganger/bluesky-official-api",
      },
      body: JSON.stringify({ identifier, password }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      throw new Error(`Bluesky session creation failed: ${response.status}`);
    }

    const body = (await response.json()) as BlueskySessionResponse;
    if (!body.accessJwt) {
      throw new Error("Bluesky session missing accessJwt");
    }

    this.accessToken = body.accessJwt;
    return body.accessJwt;
  }

  async fetchLatest(source: SourceAccount, cursor: string | null): Promise<FetchResult> {
    const baseUrl = this.env.BLUESKY_OFFICIAL_API_BASE_URL ?? "https://bsky.social/xrpc";
    const token = await this.getAccessToken(baseUrl);
    const limit = Number(this.env.SYNC_MAX_POSTS_PER_RUN ?? 20);
    const feedUrl = `${baseUrl.replace(/\/$/, "")}/app.bsky.feed.getAuthorFeed?actor=${encodeURIComponent(source.handle)}&limit=${limit}`;

    const response = await this.http.getJson<BlueskyFeedResponse>(feedUrl, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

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
  }
}
