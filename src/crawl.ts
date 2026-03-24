import pLimit from "p-limit";
import { JSDOM } from "jsdom";

// ------------------------
// Types
// ------------------------
export type ExtractedPageData = {
  url: string;
  heading: string;
  first_paragraph: string;
  outgoing_links: string[];
  image_urls: string[];
};

// ------------------------
// normalizeURL
// ------------------------
export function normalizeURL(url: string): string {
  const urlObj = new URL(url);

  const host = urlObj.hostname;
  let path = urlObj.pathname;

  if (path.endsWith("/")) {
    path = path.slice(0, -1);
  }

  return `${host}${path}`.toLowerCase();
}

// ------------------------
// getURLsFromHTML
// ------------------------
export function getURLsFromHTML(html: string, baseURL: string): string[] {
  const dom = new JSDOM(html);
  const document = dom.window.document;

  const links = document.querySelectorAll("a");
  const urls: string[] = [];

  for (const link of links) {
    const href = link.getAttribute("href");
    if (!href) continue;

    try {
      const url = new URL(href, baseURL);
      urls.push(url.href);
    } catch {
      console.error(`Invalid URL: ${href}`);
    }
  }

  return urls;
}

// ------------------------
// extractPageData
// ------------------------
export function extractPageData(
  html: string,
  pageURL: string,
): ExtractedPageData {
  const dom = new JSDOM(html);
  const document = dom.window.document;

  const heading =
    document.querySelector("h1")?.textContent ||
    document.querySelector("h2")?.textContent ||
    "";

  const main = document.querySelector("main");
  const firstParagraph =
    main?.querySelector("p")?.textContent ||
    document.querySelector("p")?.textContent ||
    "";

  const outgoing_links = getURLsFromHTML(html, pageURL);

  const images = document.querySelectorAll("img");
  const image_urls: string[] = [];

  for (const img of images) {
    const src = img.getAttribute("src");
    if (!src) continue;

    try {
      const url = new URL(src, pageURL);
      image_urls.push(url.href);
    } catch {}
  }

  return {
    url: pageURL,
    heading: heading.trim(),
    first_paragraph: firstParagraph.trim(),
    outgoing_links,
    image_urls,
  };
}

// ------------------------
// ConcurrentCrawler
// ------------------------
export class ConcurrentCrawler {
  baseURL: string;
  pages: Record<string, ExtractedPageData>;
  limit: ReturnType<typeof pLimit>;
  maxPages: number;
  shouldStop: boolean;
  allTasks: Set<Promise<void>>;

  constructor(
    baseURL: string,
    maxConcurrency: number = 3,
    maxPages: number = 50,
  ) {
    this.baseURL = baseURL;
    this.pages = {};
    this.limit = pLimit(maxConcurrency);
    this.maxPages = maxPages;
    this.shouldStop = false;
    this.allTasks = new Set();
  }

  private addPageVisit(normalizedURL: string): boolean {
    if (this.shouldStop) return false;

    if (this.pages[normalizedURL]) {
      return false;
    }

    if (Object.keys(this.pages).length >= this.maxPages) {
      this.shouldStop = true;
      console.log("Reached maximum number of pages to crawl.");
      return false;
    }

    return true;
  }

  private async getHTML(currentURL: string): Promise<string> {
    return await this.limit(async () => {
      try {
        const response = await fetch(currentURL, {
          headers: {
            "User-Agent": "BootCrawler/1.0",
          },
        });

        if (response.status >= 400) {
          console.error(`Error fetching ${currentURL}: ${response.status}`);
          return "";
        }

        const contentType = response.headers.get("content-type");
        if (!contentType || !contentType.includes("text/html")) {
          return "";
        }

        return await response.text();
      } catch (err) {
        console.error(`Error fetching ${currentURL}:`, err);
        return "";
      }
    });
  }

  private async crawlPage(currentURL: string): Promise<void> {
    if (this.shouldStop) return;

    let current: URL;
    try {
      current = new URL(currentURL);
    } catch {
      return;
    }

    const base = new URL(this.baseURL);

    // stay on same domain
    if (base.hostname !== current.hostname) {
      return;
    }

    const normalizedURL = normalizeURL(currentURL);

    const isNew = this.addPageVisit(normalizedURL);
    if (!isNew) return;

    console.log(`Crawling: ${currentURL}`);

    // 🔥 reserve slot immediately (prevents duplicates)
    this.pages[normalizedURL] = {
      url: currentURL,
      heading: "",
      first_paragraph: "",
      outgoing_links: [],
      image_urls: [],
    };

    const html = await this.getHTML(currentURL);
    if (!html) return;

    const data = extractPageData(html, currentURL);

    // overwrite placeholder with real data
    this.pages[normalizedURL] = data;

    const promises = data.outgoing_links.map((url) => {
      const task = this.crawlPage(url);

      this.allTasks.add(task);
      task.finally(() => this.allTasks.delete(task));

      return task;
    });

    await Promise.all(promises);
  }

  async crawl(): Promise<Record<string, ExtractedPageData>> {
    const initialTask = this.crawlPage(this.baseURL);
    this.allTasks.add(initialTask);

    await Promise.all(this.allTasks);

    return this.pages;
  }
}

// ------------------------
// crawlSiteAsync
// ------------------------
export async function crawlSiteAsync(
  baseURL: string,
  maxConcurrency: number,
  maxPages: number,
): Promise<Record<string, ExtractedPageData>> {
  const crawler = new ConcurrentCrawler(baseURL, maxConcurrency, maxPages);
  return await crawler.crawl();
}
