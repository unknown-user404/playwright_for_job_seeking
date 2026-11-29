const scrapeJobs = require('./scrapeJobs');
const saveJobs = require('./saveJobs');

async function main() {
  const allJobs = await scrapeJobs();

  console.log(`${allJobs.length}件の求人を取得しました。`);
  console.log(allJobs);

  const outputPath = await saveJobs(allJobs);
  console.log(`求人データを ${outputPath} に保存しました。`);
}

main().catch(error => {
  console.error('求人の取得または保存に失敗しました。', error);
  process.exitCode = 1;
});
