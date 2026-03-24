import { writeJSONReport } from "./report";
import { crawlSiteAsync } from "./crawl";

async function main() {
  const args = process.argv.slice(2);

  if (args.length < 3) {
    console.log("Usage: npm run start <URL> <maxConcurrency> <maxPages>");
    process.exit(1);
  }

  const baseURL = args[0];
  const maxConcurrency = Number(args[1]);
  const maxPages = Number(args[2]);

  console.log(`Starting crawler at: ${baseURL}`);
  console.log(`Concurrency: ${maxConcurrency}, Max Pages: ${maxPages}`);

  const pages = await crawlSiteAsync(baseURL, maxConcurrency, maxPages);

  console.log("Finished crawling.");

  // ✅ Write JSON report here (cleaner + expected timing)
  writeJSONReport(pages, "report.json");

  const firstPage = Object.values(pages)[0];
  if (firstPage) {
    console.log(`First page record: ${firstPage.url} - ${firstPage.heading}`);
  }

  console.log("\nCrawl Report:");
  for (const page in pages) {
    const data = pages[page];
    console.log(`${data.url} - ${data.heading}`);
  }
}

main();
