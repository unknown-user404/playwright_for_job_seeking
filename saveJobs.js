const fs = require('fs').promises;
const path = require('path');

// 出力先はこのスクリプトと同じフォルダーにある jobs.json です。
const outputPath = path.join(__dirname, 'jobs.json');

async function saveJobs(jobs) {
  // 先に別ファイルへ書き、最後に置き換えることで、書き込み途中の内容が残るのを防ぎます。
  const temporaryPath = `${outputPath}.${process.pid}.${Date.now()}.tmp`;
  try {
    await fs.writeFile(temporaryPath, `${JSON.stringify(jobs, null, 2)}\n`, 'utf8');
    await fs.rename(temporaryPath, outputPath);
  } catch (error) {
    try {
      // 保存に失敗したときは、作成途中の一時ファイルを片付けます。
      await fs.unlink(temporaryPath);
    } catch (cleanupError) {
      // 一時ファイルがすでに無い場合は問題ありません。それ以外の削除失敗は通知します。
      if (cleanupError.code !== 'ENOENT') {
        throw new Error(`${error.message}; 一時ファイルを削除できませんでした: ${cleanupError.message}`);
      }
    }

    // 元の保存エラーを呼び出し元へ返し、成功したように扱わないようにします。
    throw error;
  }

  // 保存したファイルの場所を実行元へ返します。
  return outputPath;
}

// 実行の入口から呼び出せるように関数を公開します。
module.exports = saveJobs;
