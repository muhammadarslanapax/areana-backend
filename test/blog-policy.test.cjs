const assert = require('node:assert/strict');
const test = require('node:test');
const {
  excerptFrom,
  isSlug,
  plainText,
  publishBlockers,
  sanitizeHtml,
  slugify,
} = require('../src/blog/blog-policy');

test('slugify turns a headline into a URL slug', () => {
  assert.equal(slugify('Padel Courts in Lahore!'), 'padel-courts-in-lahore');
  assert.equal(isSlug('padel-courts-in-lahore'), true);
  assert.equal(isSlug('Padel Courts'), false);
});

test('sanitizeHtml keeps article tags and drops scripts and unsafe URLs', () => {
  const html = sanitizeHtml(
    '<h2>Hello</h2><p onclick="alert(1)">Safe <strong>text</strong></p><script>alert(1)</script><a href="javascript:alert(1)">bad</a><a href="https://sportivo.pk/venues">venues</a><img src="/uploads/blog/a.jpg" alt="Court"><img src="javascript:alert(1)">',
  );
  assert.equal(html.includes('<script>'), false);
  assert.equal(html.includes('onclick'), false);
  assert.equal(html.includes('javascript:'), false);
  assert.match(html, /<h2>Hello<\/h2>/);
  assert.match(html, /<strong>text<\/strong>/);
  assert.match(html, /href="https:\/\/sportivo.pk\/venues"/);
  assert.match(html, /src="\/uploads\/blog\/a.jpg"/);
});

test('publish needs a title, slug, and enough article text', () => {
  assert.deepEqual(
    publishBlockers({ title: 'Hi', slug: 'Bad Slug', contentHtml: '<p>short</p>' }),
    [
      'Add a title.',
      'Use a short URL slug with letters, numbers, and hyphens.',
      'Write at least a short article before publishing.',
    ],
  );
  assert.deepEqual(
    publishBlockers({
      title: 'How to book a padel court',
      slug: 'how-to-book-a-padel-court',
      contentHtml: '<p>Pick a venue, check the hourly rate, and book a free hour that fits your group.</p>',
    }),
    [],
  );
});

test('excerptFrom strips tags and shortens long copy', () => {
  assert.equal(plainText('<p>Book a court &amp; play.</p>'), 'Book a court & play.');
  assert.equal(excerptFrom('<p>Short guide.</p>'), 'Short guide.');
});
