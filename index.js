const scrapeJobs = require('./scrapeJobs');
const saveJobs = require('./saveJobs');

// 求人の取得と保存を順番に実行します。
// scrape と save を外から渡せるようにしておくと、テスト時に本物のサイトやファイルを使わずに確認できます。
async function run({ scrape = scrapeJobs, save = saveJobs, logger = console } = {}) {
  // 全サイトの取得が終わるまで待ちます。途中で失敗した場合は下の保存処理へ進みません。
  const allJobs = await scrape();

  logger.log(`${allJobs.length}件の求人を取得しました。`);
  logger.log(allJobs);

  // 取得が成功した場合だけ結果を書き込みます。
  const outputPath = await save(allJobs);
  logger.log(`求人データを ${outputPath} に保存しました。`);
}

// このファイルを直接起動した場合だけ実処理を開始します。
// テストから読み込んだ場合に、意図せずスクレイピングが始まるのを防ぎます。
if (require.main === module) {
  run().catch(error => {
    // エラーを隠さず表示し、失敗した実行として終了コードを設定します。
    console.error('求人の取得または保存に失敗しました。', error);
    process.exitCode = 1;
  });
}

// run をテストから呼び出せるように公開します。
module.exports = { run };
