import { JSDOM } from "jsdom";

export function normalizeURL(url: string): string {
  const urlObj = new URL(url);

  const host = urlObj.hostname;
  let path = urlObj.pathname;

  if (path.endsWith("/")) {
    path = path.slice(0, -1);
  }

  return `${host}${path}`.toLowerCase();
}

export function getHeadingFromHTML(html: string): string {
  const dom = new JSDOM(html);
  const document = dom.window.document;

  const h1 = document.querySelector("h1");
  if (h1?.textContent) {
    return h1.textContent.trim();
  }

  const h2 = document.querySelector("h2");
  if (h2?.textContent) {
    return h2.textContent.trim();
  }

  return "";
}

export function getFirstParagraphFromHTML(html: string): string {
  const dom = new JSDOM(html);
  const document = dom.window.document;

  const main = document.querySelector("main");

  if (main) {
    const p = main.querySelector("p");
    if (p?.textContent) {
      return p.textContent.trim();
    }
  }

  const p = document.querySelector("p");
  if (p?.textContent) {
    return p.textContent.trim();
  }

  return "";
}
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
    } catch (err) {
      console.error(`invalid url: ${href}`);
    }
  }

  return urls;
}

export function getImagesFromHTML(html: string, baseURL: string): string[] {
  const dom = new JSDOM(html);
  const document = dom.window.document;

  const images = document.querySelectorAll("img");
  const urls: string[] = [];

  for (const img of images) {
    const src = img.getAttribute("src");
    if (!src) continue;

    try {
      const url = new URL(src, baseURL);
      urls.push(url.href);
    } catch (err) {
      console.error(`invalid image src: ${src}`);
    }
  }

  return urls;
}
export type ExtractedPageData = {
  url: string;
  heading: string;
  first_paragraph: string;
  outgoing_links: string[];
  image_urls: string[];
};

export function extractPageData(
  html: string,
  pageURL: string,
): ExtractedPageData {
  return {
    url: pageURL,
    heading: getHeadingFromHTML(html),
    first_paragraph: getFirstParagraphFromHTML(html),
    outgoing_links: getURLsFromHTML(html, pageURL),
    image_urls: getImagesFromHTML(html, pageURL),
  };
}
export async function getHTML(url: string) {
  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "BootCrawler/1.0",
      },
    });

    // Check status code
    if (response.status >= 400) {
      console.error(`Error: received status code ${response.status}`);
      return;
    }

    // Check content type
    const contentType = response.headers.get("content-type");
    if (!contentType || !contentType.includes("text/html")) {
      console.error(`Error: content-type is not text/html`);
      return;
    }

    const html = await response.text();
    console.log(html);
  } catch (err) {
    console.error(`Error fetching HTML:`, err);
  }
}
export async function crawlPage(
  baseURL: string,
  currentURL: string = baseURL,
  pages: Record<string, number> = {},
): Promise<Record<string, number>> {
  // 1. Check same domain
  const base = new URL(baseURL);
  const current = new URL(currentURL);

  if (base.hostname !== current.hostname) {
    return pages;
  }

  // 2. Normalize URL
  const normalizedURL = normalizeURL(currentURL);

  // 3. If already visited → increment count
  if (pages[normalizedURL]) {
    pages[normalizedURL]++;
    return pages;
  }

  // 4. First time seeing this page
  pages[normalizedURL] = 1;

  console.log(`Crawling: ${currentURL}`);

  // 5. Fetch HTML
  let html: string;
  try {
    const response = await fetch(currentURL, {
      headers: {
        "User-Agent": "BootCrawler/1.0",
      },
    });

    if (response.status >= 400) {
      console.error(`Error fetching ${currentURL}: ${response.status}`);
      return pages;
    }

    const contentType = response.headers.get("content-type");
    if (!contentType || !contentType.includes("text/html")) {
      return pages;
    }

    html = await response.text();
  } catch (err) {
    console.error(`Error fetching ${currentURL}:`, err);
    return pages;
  }

  // 6. Extract URLs
  const nextURLs = getURLsFromHTML(html, baseURL);

  // 7. Recursively crawl
  for (const nextURL of nextURLs) {
    pages = await crawlPage(baseURL, nextURL, pages);
  }

  return pages;
}
