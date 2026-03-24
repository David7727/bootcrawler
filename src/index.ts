import { crawlPage } from "./crawl";

async function main() {
  const args = process.argv.slice(2);

  if (args.length < 1) {
    console.log("Error: no URL provided");
    process.exit(1);
  }

  if (args.length > 1) {
    console.log("Error: too many arguments provided");
    process.exit(1);
  }

  const baseURL = args[0];

  console.log(`Starting crawler at: ${baseURL}`);

  const pages = await crawlPage(baseURL);

  console.log(pages);
}

main();
