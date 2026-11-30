const assert = require('node:assert/strict');
const test = require('node:test');
const { run } = require('../index');

test('does not save results when scraping fails', async () => {
  const scrapeError = new Error('scraping failed');
  let saveCalled = false;

  await assert.rejects(
    run({
      scrape: async () => {
        throw scrapeError;
      },
      save: async () => {
        saveCalled = true;
      },
      logger: { log() {} },
    }),
    error => error === scrapeError,
  );

  assert.equal(saveCalled, false);
});

test('saves and reports results after scraping succeeds', async () => {
  const jobs = [{ title: 'sample job' }];
  const events = [];
  const messages = [];

  await run({
    scrape: async () => {
      events.push('scrape');
      return jobs;
    },
    save: async receivedJobs => {
      events.push('save');
      assert.equal(receivedJobs, jobs);
      return 'jobs.json';
    },
    logger: {
      log: message => messages.push(message),
    },
  });

  assert.deepEqual(events, ['scrape', 'save']);
  assert.equal(messages[0], '1件の求人を取得しました。');
  assert.equal(messages[2], '求人データを jobs.json に保存しました。');
});
