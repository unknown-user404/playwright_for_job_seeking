const fs = require('fs').promises;
const path = require('path');

const outputPath = path.join(__dirname, 'jobs.json');

async function saveJobs(jobs) {
  await fs.writeFile(outputPath, `${JSON.stringify(jobs, null, 2)}\n`, 'utf8');
  return outputPath;
}

module.exports = saveJobs;
