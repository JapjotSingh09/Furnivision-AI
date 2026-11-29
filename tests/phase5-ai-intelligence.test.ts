import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateProductCompatibility,
  rankProductsByCompatibility,
  parseIntentExtractionOutput,
  buildIntentExtractionPrompt,
  buildExplanationPrompt,
  buildComparisonPrompt,
  parseComparisonOutput,
  parseRecommendationOutput,
  validateRecommendationRequest,
  validateComparisonRequest,
  type CatalogItem,
  type ExtractedIntent,
} from '../supabase/functions/furnivision-ai/contracts.ts';

const mockCatalog: CatalogItem[] = [
  {
    id: 'prod-sofa-1',
    name: 'Aura Curved Bouclé 3-Seater Sofa',
    category: 'Sofas & Couches',
    price: 54999,
    material: 'Premium Textured Bouclé, Solid Sal Wood Frame',
    dimensions: '220 x 95 x 78 cm',
    width: 220,
    height: 78,
    depth: 95,
    description: 'Sculptural organic silhouette wrapped in ivory bouclé fabric.',
    city: 'Jaipur',
    manufacturer: 'Jaipur Craft Guild',
    stockStatus: 'in_stock',
    style: 'Modern',
    color: 'Ivory',
    roomSuitability: ['living_room'],
    productTags: ['sofa', 'bouclé', 'curved', 'modern', 'living room'],
  },
  {
    id: 'prod-bed-1',
    name: 'Kyoto Solid Sheesham King Bed',
    category: 'Beds & Bedroom',
    price: 46500,
    material: '100% Seasoned Sheesham Wood',
    dimensions: '198 x 215 x 105 cm',
    width: 198,
    height: 105,
    depth: 215,
    description: 'Low-profile Japanese-inspired platform bed celebrating raw Sheesham grain.',
    city: 'Saharanpur',
    manufacturer: 'Royal Heritage Woods',
    stockStatus: 'in_stock',
    style: 'Minimalist',
    color: 'Natural Teak',
    roomSuitability: ['bedroom'],
    productTags: ['bed', 'king bed', 'sheesham', 'minimalist', 'solid wood'],
  },
  {
    id: 'prod-table-1',
    name: 'Kanso Teakwood Coffee Table',
    category: 'Sofas & Couches',
    price: 14200,
    material: 'Reclaimed Kerala Teakwood',
    dimensions: '110 x 60 x 42 cm',
    width: 110,
    height: 42,
    depth: 60,
    description: 'Subtle fluted detailing and organic rounded corners.',
    city: 'Kochi',
    manufacturer: 'Woodcraft Studio',
    stockStatus: 'in_stock',
    style: 'Minimalist',
    color: 'Honey Teak',
    roomSuitability: ['living_room'],
    productTags: ['coffee table', 'teak', 'wooden', 'minimalist'],
  },
  {
    id: 'prod-chair-1',
    name: 'Valencia Velvet Accent Armchair',
    category: 'Chairs & Seating',
    price: 19800,
    material: 'Forest Green Matte Velvet, Brass Legs',
    dimensions: '82 x 85 x 88 cm',
    width: 82,
    height: 88,
    depth: 85,
    description: 'Mid-century Italian flair meets Rajasthani brass casting.',
    city: 'Jaipur',
    manufacturer: 'Jaipur Craft Guild',
    stockStatus: 'in_stock',
    style: 'Contemporary',
    color: 'Forest Green',
    roomSuitability: ['living_room', 'home_office'],
    productTags: ['armchair', 'velvet', 'brass', 'contemporary'],
  },
  {
    id: 'prod-no-dimensions',
    name: 'Artisan Wall Sconce Mirror',
    category: 'Chairs & Seating',
    price: 8500,
    material: 'Hammered Brass',
    dimensions: null,
    width: null,
    height: null,
    depth: null,
    description: 'Carved decorative piece.',
    city: 'Jaipur',
    manufacturer: 'Jaipur Craft Guild',
    stockStatus: 'in_stock',
    style: 'Traditional',
    color: 'Brass',
    roomSuitability: ['living_room'],
    productTags: ['mirror', 'brass', 'traditional'],
  },
];

// Test 1: Search for sofa returns actual sofa products
test('Search for sofa: category matching gives top score to real sofa products', () => {
  const intent: ExtractedIntent = {
    room_type: 'living_room',
    category: 'sofa',
    style: null,
    material: null,
    max_budget: null,
    min_budget: null,
    room_size: null,
    dimensions: null,
    keywords: ['sofa'],
    summary: 'Looking for a sofa',
  };

  const ranked = rankProductsByCompatibility(mockCatalog, intent, 5);
  assert.ok(ranked.length > 0);
  assert.equal(ranked[0].item.id, 'prod-sofa-1');
  assert.equal(ranked[0].score.categoryScore, 1.0);
  assert.match(ranked[0].score.matchedAttributes.join(' '), /Category: Sofas & Couches/);
});

// Test 2: Search for wooden furniture matches wood/sheesham/teak
test('Search for wooden furniture: recognizes Sheesham and Teak as valid wood matches', () => {
  const intent: ExtractedIntent = {
    room_type: null,
    category: null,
    style: null,
    material: 'wood',
    max_budget: null,
    min_budget: null,
    room_size: null,
    dimensions: null,
    keywords: ['wood', 'wooden'],
    summary: 'Wooden furniture',
  };

  const teakTable = mockCatalog.find((p) => p.id === 'prod-table-1')!;
  const sheeshamBed = mockCatalog.find((p) => p.id === 'prod-bed-1')!;
  const velvetChair = mockCatalog.find((p) => p.id === 'prod-chair-1')!;

  const teakScore = calculateProductCompatibility(teakTable, intent);
  const sheeshamScore = calculateProductCompatibility(sheeshamBed, intent);
  const velvetScore = calculateProductCompatibility(velvetChair, intent);

  assert.equal(teakScore.materialScore, 1.0);
  assert.equal(sheeshamScore.materialScore, 1.0);
  assert.equal(velvetScore.materialScore, 0.0);
});

// Test 3: Budget ₹20,000 matches products within budget
test('Budget ₹20,000: gives full score to affordable items and penalizes expensive items', () => {
  const intent: ExtractedIntent = {
    room_type: null,
    category: null,
    style: null,
    material: null,
    max_budget: 20000,
    min_budget: null,
    room_size: null,
    dimensions: null,
    keywords: [],
    summary: 'Budget under 20k',
  };

  const chair = mockCatalog.find((p) => p.id === 'prod-chair-1')!; // ₹19,800
  const table = mockCatalog.find((p) => p.id === 'prod-table-1')!; // ₹14,200
  const sofa = mockCatalog.find((p) => p.id === 'prod-sofa-1')!;   // ₹54,999

  const chairScore = calculateProductCompatibility(chair, intent);
  const tableScore = calculateProductCompatibility(table, intent);
  const sofaScore = calculateProductCompatibility(sofa, intent);

  assert.equal(chairScore.budgetScore, 1.0);
  assert.equal(tableScore.budgetScore, 1.0);
  assert.equal(sofaScore.budgetScore, 0.0);
});

// Test 4: Budget ₹5,000 returns no fabricated products if none match
test('Budget ₹5,000: severely penalizes items far above budget', () => {
  const intent: ExtractedIntent = {
    room_type: null,
    category: null,
    style: null,
    material: null,
    max_budget: 5000,
    min_budget: null,
    room_size: null,
    dimensions: null,
    keywords: [],
    summary: 'Budget 5000',
  };

  for (const item of mockCatalog) {
    const score = calculateProductCompatibility(item, intent);
    assert.equal(score.budgetScore, 0.0);
  }
});

// Test 5: Modern furniture matches style-compatible products
test('Modern furniture: style compatibility identifies modern items', () => {
  const intent: ExtractedIntent = {
    room_type: null,
    category: null,
    style: 'Modern',
    material: null,
    max_budget: null,
    min_budget: null,
    room_size: null,
    dimensions: null,
    keywords: ['modern'],
    summary: 'Modern furniture',
  };

  const modernSofa = mockCatalog.find((p) => p.id === 'prod-sofa-1')!;
  const score = calculateProductCompatibility(modernSofa, intent);

  assert.equal(score.styleScore, 1.0);
  assert.match(score.matchedAttributes.join(' '), /Style: Modern/);
});

// Test 6: Unknown category handled gracefully without crash
test('Unknown category: does not crash and marks category score as zero', () => {
  const intent: ExtractedIntent = {
    room_type: null,
    category: 'unobtainium_hovercraft',
    style: null,
    material: null,
    max_budget: null,
    min_budget: null,
    room_size: null,
    dimensions: null,
    keywords: ['hovercraft'],
    summary: 'Unknown item',
  };

  const sofa = mockCatalog.find((p) => p.id === 'prod-sofa-1')!;
  const score = calculateProductCompatibility(sofa, intent);
  assert.equal(score.categoryScore, 0.0);
});

// Test 7: Empty prompt / invalid request returns validation error
test('Empty prompt: validateRecommendationRequest rejects empty request', () => {
  const result = validateRecommendationRequest({ prompt: '   ', roomType: '   ' });
  assert.equal(result.ok, false);
});

// Test 8: Missing product dimensions: NO false fit claim
test('Missing dimensions: missing product dimensions are NEVER claimed as a fit', () => {
  const intent: ExtractedIntent = {
    room_type: null,
    category: null,
    style: null,
    material: null,
    max_budget: null,
    min_budget: null,
    room_size: 'small',
    dimensions: null,
    keywords: [],
    summary: 'Small room furniture',
  };

  const noDimensionsItem = mockCatalog.find((p) => p.id === 'prod-no-dimensions')!;
  const score = calculateProductCompatibility(noDimensionsItem, intent);

  assert.equal(score.dimensionScore, 0.0);
  assert.ok(score.missingAttributes.some((a) => a.includes('Dimensions not available')));
});

// Test 9: Duplicate recommendations are eliminated
test('Duplicate prevention: rankProductsByCompatibility removes duplicates', () => {
  const duplicateCatalog = [...mockCatalog, mockCatalog[0], mockCatalog[1]];
  const intent: ExtractedIntent = {
    room_type: null,
    category: null,
    style: null,
    material: null,
    max_budget: null,
    min_budget: null,
    room_size: null,
    dimensions: null,
    keywords: [],
    summary: 'General search',
  };

  const ranked = rankProductsByCompatibility(duplicateCatalog, intent, 10);
  const ids = ranked.map((r) => r.item.id);
  const uniqueIds = Array.from(new Set(ids));
  assert.equal(ids.length, uniqueIds.length);
});

// Test 10: Prevention of invented product IDs
test('Prevention of invented product IDs: parseRecommendationOutput strictly drops unknown IDs', () => {
  const allowed = ['prod-sofa-1', 'prod-bed-1'];
  const fakeLlmOutput = JSON.stringify({
    items: [
      { productId: 'prod-sofa-1', reason: 'Fits your modern living room.' },
      { productId: 'invented-fake-sofa-999', reason: 'Imaginary sofa from thin air.' },
      { productId: 'prod-bed-1', reason: 'Solid Sheesham wood bed.' },
    ],
    summary: 'Recommended pieces.',
  });

  const parsed = parseRecommendationOutput(fakeLlmOutput, allowed, 5);
  assert.equal(parsed.items.length, 2);
  assert.equal(parsed.items.some((i) => i.productId === 'invented-fake-sofa-999'), false);
  assert.equal(parsed.items[0].productId, 'prod-sofa-1');
  assert.equal(parsed.items[1].productId, 'prod-bed-1');
});

// Test 11: Intent extraction prompt generation and output parsing
test('Intent extraction: parses LLM JSON into typed ExtractedIntent', () => {
  const prompt = buildIntentExtractionPrompt('I need a modern wooden sofa under ₹35,000 for my small living room');
  assert.match(prompt.system, /extract structured intent/i);
  assert.match(prompt.user, /modern wooden sofa under ₹35,000/);

  const mockLlmJson = JSON.stringify({
    room_type: 'living_room',
    category: 'sofas_couches',
    style: 'modern',
    material: 'wood',
    max_budget: 35000,
    room_size: 'small',
    keywords: ['sofa', 'wooden', 'modern'],
    summary: 'Modern wooden sofa under ₹35,000 for a small living room.',
  });

  const intent = parseIntentExtractionOutput(mockLlmJson);
  assert.equal(intent.room_type, 'living_room');
  assert.equal(intent.category, 'sofas_couches');
  assert.equal(intent.style, 'modern');
  assert.equal(intent.material, 'wood');
  assert.equal(intent.max_budget, 35000);
  assert.equal(intent.room_size, 'small');
});

// Test 12: Comparison request validation
test('Comparison request validation: validates product count and uniqueness', () => {
  assert.equal(validateComparisonRequest({ productIds: ['p1'] }).ok, false);
  assert.equal(validateComparisonRequest({ productIds: ['p1', 'p2'] }).ok, true);
  assert.equal(validateComparisonRequest({ productIds: ['p1', 'p1'] }).ok, false); // Not distinct
  assert.equal(validateComparisonRequest({ productIds: ['p1', 'p2', 'p3', 'p4', 'p5'] }).ok, false); // Max 4
});

// Test 13: Comparison prompt & parsing
test('Comparison prompt & parsing: builds comparison payload and parses output', () => {
  const prompt = buildComparisonPrompt([mockCatalog[0], mockCatalog[1]]);
  assert.match(prompt.system, /Furniture Comparison Specialist/);
  assert.match(prompt.user, /prod-sofa-1/);

  const mockCompareResult = JSON.stringify({
    aiSummary: 'The Aura sofa offers contemporary curved comfort, while the Kyoto bed provides solid Sheesham durability.',
  });
  const parsed = parseComparisonOutput(mockCompareResult);
  assert.match(parsed.aiSummary, /Aura sofa/);
});

// Test 14: Grounded explanation prompt contains real ranked candidates
test('Explanation prompt: references only verified catalog candidates', () => {
  const ranked = rankProductsByCompatibility(mockCatalog.slice(0, 2), {
    room_type: 'living_room',
    category: 'sofa',
    style: 'modern',
    material: 'wood',
    max_budget: 60000,
    min_budget: null,
    room_size: null,
    dimensions: null,
    keywords: [],
    summary: 'Modern living room piece',
  }, 2);

  const explanation = buildExplanationPrompt(ranked, {
    room_type: 'living_room',
    category: 'sofa',
    style: 'modern',
    material: 'wood',
    max_budget: 60000,
    min_budget: null,
    room_size: null,
    dimensions: null,
    keywords: [],
    summary: 'Modern living room piece',
  });

  assert.match(explanation.system, /Mention ONLY verified facts/);
  assert.match(explanation.user, /prod-sofa-1/);
});
