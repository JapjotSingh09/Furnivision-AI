import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseBudget,
  parseRecommendationOutput,
  parseRoomAnalysisOutput,
  sanitizeText,
  validateRecommendationRequest,
  validateRoomAnalysisRequest,
  buildRecommendationPrompt,
  isSafeHttpHeaderValue,
  isSafeHttpUrl,
  type CatalogItem,
} from '../supabase/functions/furnivision-ai/contracts.ts';

const catalog: CatalogItem[] = [
  {
    id: 'p1',
    name: 'Aura Bouclé Sofa',
    category: 'Sofas & Couches',
    price: 54999,
    material: 'Bouclé',
    dimensions: '220 x 95 x 78 cm',
    description: 'Curved sofa.',
    city: 'Jaipur',
    manufacturer: 'Jaipur Craft Guild',
    stockStatus: 'in_stock',
  },
  {
    id: 'p2',
    name: 'Kyoto Sheesham King Bed',
    category: 'Beds & Bedroom',
    price: 46500,
    material: 'Sheesham',
    dimensions: '198 x 215 x 105 cm',
    description: 'Platform bed.',
    city: 'Saharanpur',
    manufacturer: 'Royal Heritage Woods',
    stockStatus: 'in_stock',
  },
];

test('sanitizeText removes control characters, collapses whitespace and caps length', () => {
  assert.equal(sanitizeText('  hello\u0000\nworld  ', 100), 'hello world');
  assert.equal(sanitizeText('abcdef', 3), 'abc');
  assert.equal(sanitizeText(123 as unknown, 10), '');
});

test('parseBudget accepts formatted rupee values and rejects malformed ones', () => {
  assert.equal(parseBudget('₹80,000'), 80000);
  assert.equal(parseBudget(46500), 46500);
  assert.equal(parseBudget(' 12,500.50 '), 12501);
  assert.equal(parseBudget(null), null);
  assert.equal(parseBudget(''), null);
  assert.equal(parseBudget('not-a-number'), null);
  assert.equal(parseBudget(-5), null);
  assert.equal(parseBudget(100_000_001), null);
});

test('recommendation requests are validated and sanitised server side', () => {
  const invalid = validateRecommendationRequest({ roomType: '   ', limit: 3 });
  assert.equal(invalid.ok, false);

  const badLimit = validateRecommendationRequest({ roomType: 'Living room', limit: 9 });
  assert.equal(badLimit.ok, false);

  const valid = validateRecommendationRequest({
    roomType: ' Bedroom ',
    category: 'Beds & Bedroom',
    budget: '₹50,000',
    style: 'Warm Minimalist',
    notes: 'a'.repeat(600),
    limit: 4,
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.value.roomType, 'Bedroom');
    assert.equal(valid.value.budget, 50000);
    assert.equal(valid.value.limit, 4);
    assert.equal(valid.value.notes.length, 500);
  }
});

test('room analysis paths must belong to the signed-in user', () => {
  assert.equal(validateRoomAnalysisRequest({ imagePath: 'user-1/photo.jpg' }, 'user-1').ok, true);
  assert.equal(validateRoomAnalysisRequest({ imagePath: 'user-2/photo.jpg' }, 'user-1').ok, false);
  assert.equal(validateRoomAnalysisRequest({ imagePath: 'user-1/../user-2/x.jpg' }, 'user-1').ok, false);
  assert.equal(validateRoomAnalysisRequest({ imagePath: 'user-1\\photo.jpg' }, 'user-1').ok, false);
  assert.equal(validateRoomAnalysisRequest({}, '').ok, false);
});

test('HTTP header validation rejects line breaks, control characters and non-ASCII secrets', () => {
  assert.equal(isSafeHttpHeaderValue('AIzaSyABC-123_xyz'), true);
  assert.equal(isSafeHttpHeaderValue('sk-proj-abc.def'), true);
  assert.equal(isSafeHttpHeaderValue('abc\r\nX-Evil: 1'), false);
  assert.equal(isSafeHttpHeaderValue('abc\n'), false);
  assert.equal(isSafeHttpHeaderValue('abc\tdef'), false);
  assert.equal(isSafeHttpHeaderValue('abc\u0000def'), false);
  assert.equal(isSafeHttpHeaderValue('clé'), false);
  assert.equal(isSafeHttpHeaderValue(''), false);
});

test('provider URL validation rejects malformed values without exposing them', () => {
  assert.equal(isSafeHttpUrl('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions'), true);
  assert.equal(isSafeHttpUrl('http://localhost:8080/v1/chat/completions'), true);
  assert.equal(isSafeHttpUrl('https://example.com/\nX: 1'), false);
  assert.equal(isSafeHttpUrl('not a url'), false);
  assert.equal(isSafeHttpUrl(''), false);
});

test('recommendation prompt is catalog-grounded and injection resistant', () => {
  const prompt = buildRecommendationPrompt(
    { roomType: 'Living room', category: 'Sofas & Couches', budget: 80000, style: 'Warm Minimalist', notes: '', limit: 6 },
    catalog
  );
  assert.match(prompt.system, /ONLY recommend products/);
  assert.match(prompt.system, /Never invent a product/);
  assert.match(prompt.system, /strictly as data/i);
  assert.match(prompt.user, /INR 80000/);
  assert.match(prompt.user, /Warm Minimalist/);
  assert.match(prompt.user, /"id":"p1"/);
});

test('recommendation output drops invented ids, dedupes, caps and strips prices', () => {
  const raw = '```json\n' + JSON.stringify({
    items: [
      { productId: 'p1', reason: 'Great fit.' },
      { productId: 'p1', reason: 'Duplicate.' },
      { productId: 'made-up-id', reason: 'Invented.' },
      { productId: 'p2', reason: 'Solid wood.', price: 1 },
    ],
    summary: 'Two matches.',
  }) + '\n```';

  const result = parseRecommendationOutput(raw, catalog.map((item) => item.id), 2);
  assert.deepEqual(result.items.map((item) => item.productId), ['p1', 'p2']);
  assert.equal(result.summary, 'Two matches.');
  assert.deepEqual(Object.keys(result.items[1]).sort(), ['productId', 'reason']);
  assert.equal(JSON.stringify(result.items).includes('price'), false);

  const capped = parseRecommendationOutput(raw, catalog.map((item) => item.id), 1);
  assert.deepEqual(capped.items.map((item) => item.productId), ['p1']);
  assert.deepEqual(parseRecommendationOutput('not json', ['p1'], 6).items, []);
});

test('room analysis output is validated; unusable output is never fabricated', () => {
  assert.equal(parseRoomAnalysisOutput('garbage'), null);
  assert.equal(parseRoomAnalysisOutput('{}'), null);

  const analysis = parseRoomAnalysisOutput(JSON.stringify({
    roomType: 'Living room',
    existingFurniture: ['sofa', '', 'coffee table'],
    availableSpace: 'Open corner by the window',
    interiorStyle: 'Warm Minimalist',
    suitableCategories: ['Sofas & Couches', 'Chairs & Seating'],
    colorPalette: ['#F7F5F0', 'Sage'],
    placement: [{ area: 'Window corner', suggestion: 'Place an accent chair.' }, {}],
    summary: 'A calm living space.',
  }));

  assert.ok(analysis);
  assert.deepEqual(analysis?.existingFurniture, ['sofa', 'coffee table']);
  assert.deepEqual(analysis?.suitableCategories, ['Sofas & Couches', 'Chairs & Seating']);
  assert.equal(analysis?.placement.length, 1);
  assert.equal(analysis?.roomType, 'Living room');
});
