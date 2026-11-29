// Static security assertions for the Phase 4 AI / room-upload feature.
// Runs offline as part of `npm test`; it does not require live credentials.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const read = (path) => readFileSync(join(root, path), 'utf8');
const checks = [];

const check = (name, condition) => {
  checks.push({ name, ok: Boolean(condition) });
};

const sql = read('supabase/phase4_ai_room_storage.sql');
const edge = read('supabase/functions/furnivision-ai/index.ts');
const storageService = read('src/services/storageService.ts');
const aiService = read('src/services/aiService.ts');
const aiContracts = read('supabase/functions/furnivision-ai/contracts.ts');
const assistantPage = read('src/pages/AIAssistant.tsx');
const homePage = read('src/pages/Home.tsx');
const showcase = read('src/components/AIRecommendationShowcase.tsx');
const studioPage = read('src/pages/RoomStudio.tsx');

// --- Storage policy hardening -------------------------------------------------
check('private room-images bucket is declared non-public', /'room-images',\s*'room-images',\s*false/.test(sql));
check('room images are restricted to the caller folder', /\(storage\.foldername\(name\)\)\[1\] = auth\.uid\(\)::text/.test(sql));
check('room image policies require an authenticated role', /auth\.role\(\) = 'authenticated'/.test(sql));
check('no public SELECT policy exists for room images', !/CREATE POLICY[^\n]*public[^\n]*room image/i.test(sql));
check('no public URL is generated for room images', !/getPublicUrl/.test(storageService.split('uploadRoomImage')[1] || ''));
check('new SQL only touches storage.objects / storage.buckets', !/ALTER TABLE public\./.test(sql) && !/DROP TABLE/.test(sql));
check('new SQL does not disable RLS', !/DISABLE ROW LEVEL SECURITY/i.test(sql));

// --- Server-side AI boundary --------------------------------------------------
check('AI key is read from server secrets only', /env\('AI_API_KEY'\)/.test(edge) && /Deno\.env\.get\(name\)/.test(edge));
check('Edge Function verifies the caller JWT', /auth\.getUser\(token\)/.test(edge));
check('recommendations use the caller JWT client (RLS intact)', /userClient\s*\n?\s*\.from\('products'\)/.test(edge));
check('missing credentials return AI_NOT_CONFIGURED', /'AI_NOT_CONFIGURED'/.test(edge));
check('invented product ids are filtered by parseRecommendationOutput', /parseRecommendationOutput\(/.test(edge));
check('browser service never reads an API key', !/Deno\.env|AI_API_KEY|sk-[A-Za-z0-9]/.test(aiService));
check('API key header value is validated before fetch', /isSafeHttpHeaderValue\(apiKey\)/.test(edge) && /Authorization: `Bearer \$\{config\.apiKey\}`/.test(edge));
check('provider URL is validated before fetch', /isSafeHttpUrl\(/.test(edge) && /isSafeHttpUrl/.test(aiContracts));
check('config validation runs before callLlm', edge.indexOf('validateAiConfiguration()') < edge.indexOf('await callLlm('));
check('assistant no longer uses a timer-based fake reply', !/setTimeout|replyTimer/.test(assistantPage));
check('assistant passes AI reasons to real catalog cards', /reason=\{reasons\.get\(/.test(assistantPage));
check('studio no longer shows fabricated fit or clearance metrics', !/96%|Walking Corridor|alert\(/.test(studioPage));
check('studio labels overlays as conceptual, not AI renders', /CONCEPTUAL OVERLAY/.test(studioPage) && /AI-generated analysis/.test(studioPage));

// --- Budget precedence / honest AI presentation -----------------------------
check('assistant sends budget provenance to the Edge Function', /budgetTouched:/.test(assistantPage) && /userPreferences/.test(assistantPage));
check('assistant syncs the displayed budget from the engine response', /effectiveBudget/.test(assistantPage) && /budgetSource/.test(assistantPage));
check('Edge Function resolves budget precedence server side', /resolveBudgetPrecedence\(/.test(edge) && !/intent\.max_budget = validated\.value\.budget/.test(edge));
check('catalogue query enforces the effective budget', /\.lte\('price', effectiveBudget\)/.test(edge) && /filterProductsByMaxBudget\(/.test(edge));
check('homepage does not fabricate clearance or space-match figures', !/96\.4%|42 inches|FurniSpatial/.test(homePage + showcase));
check('homepage CTA is Explore AI Recommendations', /Explore AI Recommendations/.test(homePage + showcase));
check('homepage sample scenario is clearly labelled', /Sample Scenario|Sample scenario/.test(showcase));

// --- Frontend secret scan -----------------------------------------------------
const sourceFiles = [];
const walk = (dir) => {
  for (const entry of readdirSync(join(root, dir))) {
    const path = join(dir, entry);
    if (statSync(join(root, path)).isDirectory()) walk(path);
    else if (/\.(ts|tsx|js|jsx|env)$/.test(entry)) sourceFiles.push(path);
  }
};
walk('src');
const leaked = sourceFiles.filter((path) => {
  const content = read(path);
  return /sk-[A-Za-z0-9]{16,}/.test(content) || /service_role\s*[:=]/i.test(content);
});
check('no provider key or service-role credential in src/', leaked.length === 0);

// --- Report -------------------------------------------------------------------
let failed = 0;
for (const { name, ok } of checks) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
  if (!ok) failed += 1;
}
console.log(`\n${checks.length - failed}/${checks.length} Phase 4 security checks passed.`);
if (failed > 0) process.exitCode = 1;
