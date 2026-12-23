const assert = require('node:assert/strict');
const test = require('node:test');
const {
  cleanEmail,
  cleanGallery,
  cleanMediaUrl,
  cleanPhone,
  cleanWebsite,
  companyPublishBlockers,
  isSlug,
  projectPublishBlockers,
  slugify,
} = require('../src/builders/builders-policy');

test('slugify turns a company name into a URL slug', () => {
  assert.equal(slugify('Arena Build Co!'), 'arena-build-co');
  assert.equal(isSlug('arena-build-co'), true);
  assert.equal(isSlug('Arena Build'), false);
});

test('media URLs accept uploads and https, and reject junk', () => {
  assert.equal(cleanMediaUrl('/uploads/builders/a.jpg'), '/uploads/builders/a.jpg');
  assert.equal(cleanMediaUrl('https://cdn.example.com/a.jpg'), 'https://cdn.example.com/a.jpg');
  assert.throws(() => cleanMediaUrl('javascript:alert(1)'));
  assert.deepEqual(cleanGallery(['/uploads/a.jpg', '/uploads/a.jpg', '']), ['/uploads/a.jpg']);
});

test('contact cleaners validate phone, email, and website', () => {
  assert.equal(cleanPhone('+92 300 1234567'), '+92 300 1234567');
  assert.throws(() => cleanPhone('abc'));
  assert.equal(cleanEmail('Hello@Sportivo.PK'), 'hello@sportivo.pk');
  assert.equal(cleanWebsite('sportivo.pk'), 'https://sportivo.pk/');
});

test('publish blockers require company about and project cover', () => {
  assert.deepEqual(
    companyPublishBlockers({
      name: 'Build Co',
      slug: 'build-co',
      typeId: 't1',
      city: 'Lahore',
      about: 'We design and build indoor sports arenas across Punjab.',
    }),
    [],
  );
  assert.ok(companyPublishBlockers({ name: 'A', slug: 'a', typeId: '', city: '', about: 'short' }).length > 0);
  assert.deepEqual(projectPublishBlockers({ title: 'Arena One', slug: 'arena-one', coverUrl: '/uploads/a.jpg' }), []);
  assert.ok(projectPublishBlockers({ title: 'Arena One', slug: 'arena-one', coverUrl: null }).includes('Add a project cover image before publishing.'));
});
