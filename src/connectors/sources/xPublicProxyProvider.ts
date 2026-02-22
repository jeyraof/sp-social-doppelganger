import type { SourceFetcher } from "../../domain/interfaces.js";
import type { FetchResult, ProviderType, SocialPlatform, SourceAccount } from "../../domain/types.js";
import { HttpClient } from "./httpClient.js";
import { parseCsvList, shortenError, uniqueList } from "./endpointPool.js";
import { getNewestPostId, parseRssItems, takeSinceCursor } from "./parsers.js";

export class XPublicProxyProvider implements SourceFetcher {
  public readonly platform: SocialPlatform = "x";
  public readonly providerType: ProviderType = "public_proxy";
  private readonly http: HttpClient;

  constructor(private readonly env: NodeJS.ProcessEnv) {
    this.http = new HttpClient("sp-social-doppelganger/x-public-proxy");
  }

  private getBaseUrls(): string[] {
    const envList = parseCsvList(this.env.X_PUBLIC_PROXY_RSS_BASE_URLS);
    if (envList.length > 0) {
      return uniqueList(envList);
    }

    const single = this.env.X_PUBLIC_PROXY_RSS_BASE_URL;
    if (single) {
      return [single];
    }

    return uniqueList([
      "https://xcancel.com",
      "https://nitter.poast.org",
      "https://nitter.privacyredirect.com",
    ]);
  }

  async fetchLatest(source: SourceAccount, cursor: string | null): Promise<FetchResult> {
    const failures: string[] = [];
    const limit = Number(this.env.SYNC_MAX_POSTS_PER_RUN ?? 20);

    for (const baseUrl of this.getBaseUrls()) {
      const rssUrl = `${baseUrl.replace(/\/$/, "")}/${encodeURIComponent(source.handle)}/rss`;
      try {
        const xml = await this.http.getText(rssUrl);
        const items = parseRssItems(xml);

        const posts = items.map((item) => {
          const link = item.link;
          const id = item.guid || link.split("/").at(-1) || link;
          const text = item.description || item.title;
          return {
            externalPostId: id,
            authorHandle: source.handle,
            text,
            mediaUrls: [],
            postedAt: new Date(item.pubDate || Date.now()).toISOString(),
            sourceUrl: link,
          };
        });

        const latest = takeSinceCursor(posts, cursor).slice(0, limit);
        return {
          posts: latest,
          nextCursor: getNewestPostId(posts, cursor),
          usedProvider: this.providerType,
        };
      } catch (error) {
        failures.push(`${rssUrl}: ${shortenError(error)}`);
      }
    }

    throw new Error(`X public proxy endpoints failed. ${failures.join(" | ")}`);
  }
}
