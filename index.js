const scrapeJobs = require('./scrapeJobs');
const saveJobs = require('./saveJobs');

async function run({ scrape = scrapeJobs, save = saveJobs, logger = console } = {}) {
  const allJobs = await scrape();

  logger.log(`${allJobs.length}件の求人を取得しました。`);
  logger.log(allJobs);

  const outputPath = await save(allJobs);
  logger.log(`求人データを ${outputPath} に保存しました。`);
}

if (require.main === module) {
  run().catch(error => {
    console.error('求人の取得または保存に失敗しました。', error);
    process.exitCode = 1;
  });
}

module.exports = { run };
