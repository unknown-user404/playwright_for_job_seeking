const assert = require('node:assert/strict');
const test = require('node:test');
const { buildPageSignature, extractJobCards } = require('../scrapers/jobCards');

function createCard(elements) {
  return {
    querySelector: selector => elements[selector] || null,
  };
}

async function withMockDocument(cards, callback) {
  const hadDocument = Object.prototype.hasOwnProperty.call(globalThis, 'document');
  const originalDocument = globalThis.document;

  globalThis.document = {
    querySelectorAll: () => cards,
  };

  try {
    return await callback();
  } finally {
    if (hadDocument) {
      globalThis.document = originalDocument;
    } else {
      delete globalThis.document;
    }
  }
}

test('extracts shared job-card fields and supports a site company override', async () => {
  const cards = [
    createCard({
      '.title': { innerText: '  Frontend engineer  ', href: 'https://jobs.example/1' },
      '.url': { href: 'https://jobs.example/detail/1' },
      '.company-link': { innerText: 'Agency' },
      '.company': { innerText: 'Client' },
    }),
    createCard({
      '.company': { innerText: 'No title should be discarded' },
    }),
  ];
  const selectors = {
    cards: '.card',
    title: '.title',
    url: '.url',
    companyLinks: ['.company-link'],
    companyFields: ['.company'],
  };

  const jobs = await withMockDocument(cards, () => extractJobCards(
    { evaluate: async (callback, argument) => callback(argument) },
    selectors,
    'Known source company',
  ));

  assert.deepEqual(jobs, [{
    title: 'Frontend engineer',
    origin_company: 'Known source company',
    url: 'https://jobs.example/detail/1',
  }]);
});

test('falls back to title links and card company fields', async () => {
  const cards = [
    createCard({
      '.title': { innerText: 'Backend engineer', href: 'https://jobs.example/2' },
      '.company': { innerText: '  Hiring agency  ' },
    }),
  ];
  const selectors = {
    cards: '.card',
    title: '.title',
    companyLinks: [],
    companyFields: ['.company'],
  };

  const jobs = await withMockDocument(cards, () => extractJobCards(
    { evaluate: async (callback, argument) => callback(argument) },
    selectors,
  ));

  assert.deepEqual(jobs, [{
    title: 'Backend engineer',
    origin_company: 'Hiring agency',
    url: 'https://jobs.example/2',
  }]);
});

test('builds page signatures from URLs and falls back to title and company', () => {
  assert.equal(
    buildPageSignature([
      { title: 'Job one', origin_company: 'Agency', url: 'https://jobs.example/1' },
      { title: 'Job two', origin_company: 'Agency', url: null },
    ]),
    'https://jobs.example/1\nJob two\u0000Agency',
  );
});
