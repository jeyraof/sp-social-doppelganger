import type { NormalizedPost } from "../../domain/types.js";

interface RssItem {
  guid: string;
  link: string;
  title: string;
  description: string;
  pubDate: string;
}

function decodeXmlEntities(input: string): string {
  return input
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'");
}

export function stripHtml(input: string): string {
  return decodeXmlEntities(input.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}

function readTag(itemXml: string, tagName: string): string {
  const match = itemXml.match(new RegExp(`<${tagName}>([\\s\\S]*?)</${tagName}>`, "i"));
  return match?.[1]?.trim() ?? "";
}

export function parseRssItems(xml: string): RssItem[] {
  const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/gi) ?? [];
  return itemMatches.map((itemXml) => ({
    guid: stripHtml(readTag(itemXml, "guid")),
    link: stripHtml(readTag(itemXml, "link")),
    title: stripHtml(readTag(itemXml, "title")),
    description: stripHtml(readTag(itemXml, "description")),
    pubDate: stripHtml(readTag(itemXml, "pubDate")),
  }));
}

export function takeSinceCursor(posts: NormalizedPost[], cursor: string | null): NormalizedPost[] {
  if (!cursor) {
    return posts;
  }

  const next: NormalizedPost[] = [];
  for (const post of posts) {
    if (post.externalPostId === cursor) {
      break;
    }
    next.push(post);
  }
  return next;
}

export function getNewestPostId(posts: NormalizedPost[], fallback: string | null): string | null {
  return posts[0]?.externalPostId ?? fallback;
}
