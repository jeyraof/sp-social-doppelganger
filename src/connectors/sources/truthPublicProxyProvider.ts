import type { SourceFetcher } from "../../domain/interfaces.js";
import type { FetchResult, ProviderType, SocialPlatform, SourceAccount } from "../../domain/types.js";
import { HttpClient } from "./httpClient.js";
import { parseCsvList, shortenError, uniqueList } from "./endpointPool.js";
import { getNewestPostId, parseRssItems, takeSinceCursor } from "./parsers.js";

export class TruthPublicProxyProvider implements SourceFetcher {
  public readonly platform: SocialPlatform = "truthsocial";
  public readonly providerType: ProviderType = "public_proxy";
  private readonly http: HttpClient;

  constructor(private readonly env: NodeJS.ProcessEnv) {
    this.http = new HttpClient("sp-social-doppelganger/truth-public-proxy");
  }

  private getRssUrls(handle: string): string[] {
    const explicitUrls = parseCsvList(this.env.TRUTHSOCIAL_PUBLIC_PROXY_RSS_URLS);
    if (explicitUrls.length > 0) {
      return uniqueList(explicitUrls);
    }

    const singleUrl = this.env.TRUTHSOCIAL_PUBLIC_PROXY_RSS_URL;
    if (singleUrl) {
      return [singleUrl];
    }

    if (handle.toLowerCase() === "realdonaldtrump") {
      return ["https://trumpstruth.org/feed"];
    }

    const template = this.env.TRUTHSOCIAL_PUBLIC_PROXY_RSS_URL_TEMPLATE;
    if (template) {
      return [template.replaceAll("{handle}", encodeURIComponent(handle))];
    }

    const baseUrl = this.env.TRUTHSOCIAL_PUBLIC_PROXY_BASE_URL;
    if (baseUrl) {
      return [`${baseUrl.replace(/\/$/, "")}/@${encodeURIComponent(handle)}.rss`];
    }

    throw new Error(
      `No public Truth Social RSS endpoint configured for @${handle}. Set TRUTHSOCIAL_PUBLIC_PROXY_RSS_URLS.`,
    );
  }

  async fetchLatest(source: SourceAccount, cursor: string | null): Promise<FetchResult> {
    const failures: string[] = [];
    const limit = Number(this.env.SYNC_MAX_POSTS_PER_RUN ?? 20);

    for (const rssUrl of this.getRssUrls(source.handle)) {
      try {
        const xml = await this.http.getText(rssUrl);
        const items = parseRssItems(xml);

        const posts = items.map((item) => {
          const link = item.link;
          const id = item.guid || link.split("/").at(-1) || link;
          return {
            externalPostId: id,
            authorHandle: source.handle,
            text: item.description || item.title,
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

    throw new Error(`Truth Social public proxy endpoints failed. ${failures.join(" | ")}`);
  }
}
