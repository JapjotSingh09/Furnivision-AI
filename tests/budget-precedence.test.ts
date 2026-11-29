import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractBudgetFromText,
  filterProductsByMaxBudget,
  formatINR,
  parseBudget,
  resolveBudgetPrecedence,
  validateRecommendationRequest,
  type CatalogItem,
} from '../supabase/functions/furnivision-ai/contracts.ts';

const catalog: CatalogItem[] = [
  { id: 'cheap', name: 'Kanso Table', category: 'Coffee Tables', price: 14200, material: 'Teak', dimensions: null, description: '', city: 'Kochi', manufacturer: 'Studio', stockStatus: 'in_stock' },
  { id: 'boundary', name: 'Boundary Sofa', category: 'Sofas & Couches', price: 60000, material: 'Bouclé', dimensions: null, description: '', city: 'Jaipur', manufacturer: 'Studio', stockStatus: 'in_stock' },
  { id: 'expensive', name: 'Luxury Sofa', category: 'Sofas & Couches', price: 85000, material: 'Velvet', dimensions: null, description: '', city: 'Jaipur', manufacturer: 'Studio', stockStatus: 'in_stock' },
];

test('Indian currency parsing accepts exact boundaries and rejects invalid values', () => {
  assert.equal(parseBudget('₹20,000'), 20000);
  assert.equal(parseBudget('₹60,000'), 60000);
  assert.equal(parseBudget('₹85,000'), 85000);
  assert.equal(parseBudget('₹1,00,000'), 100000);
  assert.equal(parseBudget(20000), 20000);
  assert.equal(parseBudget(60000), 60000);
  assert.equal(parseBudget(85000), 85000);
  assert.equal(parseBudget(100000), 100000);

  assert.equal(parseBudget('₹-5,000'), null);
  assert.equal(parseBudget(-1), null);
  assert.equal(parseBudget(0), null);
  assert.equal(parseBudget('sixty thousand'), null);
  assert.equal(parseBudget(''), null);
  assert.equal(formatINR(100000), '₹1,00,000');
});

test('natural language budgets from the required scenarios extract exact amounts', () => {
  assert.equal(extractBudgetFromText('Under ₹20,000'), 20000);
  assert.equal(extractBudgetFromText('Under ₹60,000'), 60000);
  assert.equal(extractBudgetFromText('Under ₹85,000'), 85000);
  assert.equal(extractBudgetFromText('Budget ₹1 lakh'), 100000);
  assert.equal(extractBudgetFromText('Maximum ₹60,000'), 60000);
  assert.equal(extractBudgetFromText('Sofa under 20k'), 20000);
  assert.equal(extractBudgetFromText('Find a sofa under 20,000'), 20000);
});

test('room dimensions are never mistaken for a budget', () => {
  const scenario =
    'I have a 14x16 ft living room with warm wooden floors and a budget of ₹85,000. Recommend a statement sofa and coffee table with clean lines.';
  assert.equal(extractBudgetFromText(scenario), 85000);
  assert.equal(extractBudgetFromText('A 12 x 14 ft bedroom'), null);
  assert.equal(extractBudgetFromText('A sofa for four people'), null);
});

test('explicit prompt budget overrides an untouched default filter', () => {
  const resolution = resolveBudgetPrecedence({
    promptBudget: 20000,
    filterBudget: 60000,
    filterTouched: false,
  });
  assert.deepEqual(resolution, { budget: 20000, source: 'prompt' });
});

test('manually edited filter is respected and reported', () => {
  const resolution = resolveBudgetPrecedence({
    promptBudget: 20000,
    filterBudget: 35000,
    filterTouched: true,
  });
  assert.deepEqual(resolution, { budget: 35000, source: 'manual_filter' });
});

test('untouched default applies only when the prompt has no budget', () => {
  assert.deepEqual(
    resolveBudgetPrecedence({ promptBudget: null, filterBudget: 60000, filterTouched: false }),
    { budget: 60000, source: 'default_filter' }
  );
  assert.deepEqual(
    resolveBudgetPrecedence({ promptBudget: null, filterBudget: null, filterTouched: false }),
    { budget: null, source: 'none' }
  );
  // A cleared manual filter must not block a prompt budget.
  assert.deepEqual(
    resolveBudgetPrecedence({ promptBudget: 20000, filterBudget: null, filterTouched: true }),
    { budget: 20000, source: 'prompt' }
  );
});

test('strict budget filtering is inclusive and removes over-budget products', () => {
  assert.deepEqual(
    filterProductsByMaxBudget(catalog, 60000).map((item) => item.id),
    ['cheap', 'boundary']
  );
  assert.deepEqual(
    filterProductsByMaxBudget(catalog, 20000).map((item) => item.id),
    ['cheap']
  );
  assert.equal(filterProductsByMaxBudget(catalog, null).length, catalog.length);
  assert.ok(filterProductsByMaxBudget(catalog, 60000).every((item) => item.price <= 60000));
});

test('request validation accepts 60,000 and rejects genuinely invalid budgets', () => {
  const valid = validateRecommendationRequest({
    prompt: 'Find a sofa under ₹60,000',
    budget: '₹60,000',
    budgetTouched: true,
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.value.budget, 60000);
    assert.equal(valid.value.budgetTouched, true);
  }

  for (const bad of [-5000, '₹-5,000', 'not-a-number', '999999999999']) {
    const result = validateRecommendationRequest({ roomType: 'Living room', budget: bad });
    assert.equal(result.ok, false, `expected ${String(bad)} to be rejected`);
  }
  assert.equal(
    validateRecommendationRequest({ roomType: 'Living room', budget: '' }).ok,
    true
  );
});

test('budget provenance is available for display without recomputing in the browser', () => {
  const resolved = resolveBudgetPrecedence({
    promptBudget: 85000,
    filterBudget: 60000,
    filterTouched: false,
  });
  assert.equal(formatINR(resolved.budget!), '₹85,000');
  assert.equal(resolved.source, 'prompt');
});
