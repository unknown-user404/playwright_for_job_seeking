const { chromium } = require('playwright');
const enJapan = require('./scrapers/enJapan');
const cdc = require('./scrapers/cdc');

const scrapers = [
  enJapan,
  cdc,
];

function normalizeJob(job, source) {
  return {
    title: job.title.trim(),
    origin_company: job.origin_company?.trim() || null,
    source,
    url: job.url || null,
  };
}

async function scrapeJobs() {
  const browser = await chromium.launch({ headless: true });

  try {
    const allJobs = [];

    for (const scraper of scrapers) {
      const page = await browser.newPage();
      const siteJobs = await scraper.scrape(page);

      allJobs.push(...siteJobs.map(job => normalizeJob(job, scraper.source)));
      console.log(`${scraper.name}：${siteJobs.length}件取得`);

      await page.close();
    }

    return allJobs;
  } finally {
    await browser.close();
  }
}

module.exports = scrapeJobs;
