const fs = require('fs').promises;
const path = require('path');

const outputPath = path.join(__dirname, 'jobs.json');

async function saveJobs(jobs) {
  const temporaryPath = `${outputPath}.${process.pid}.${Date.now()}.tmp`;
  try {
    await fs.writeFile(temporaryPath, `${JSON.stringify(jobs, null, 2)}\n`, 'utf8');
    await fs.rename(temporaryPath, outputPath);
  } catch (error) {
    try {
      await fs.unlink(temporaryPath);
    } catch (cleanupError) {
      if (cleanupError.code !== 'ENOENT') {
        throw new Error(`${error.message}; 一時ファイルを削除できませんでした: ${cleanupError.message}`);
      }
    }

    throw error;
  }

  return outputPath;
}

module.exports = saveJobs;
