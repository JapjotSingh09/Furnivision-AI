// Optional live AI integration check.
// Run with `npm run test:ai:live` after configuring the Edge Function secrets.
// Skips cleanly when credentials are not available; never prints secret values.
const apiKey = (process.env.AI_API_KEY || '').trim();
const apiUrl = (process.env.AI_API_URL || 'https://api.openai.com/v1/chat/completions').trim();
const model = (process.env.AI_TEXT_MODEL || 'gpt-4o-mini').trim();

if (!apiKey) {
  console.log('SKIPPED  AI live check: AI_API_KEY is not configured in this environment.');
  console.log('         Set Supabase secrets (AI_API_KEY, AI_API_URL, AI_TEXT_MODEL, AI_VISION_MODEL) first.');
  process.exit(0);
}

try {
  const response = await fetch(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: 'Return only the JSON object {"ok":true}.' },
        { role: 'user', content: 'Connectivity check.' },
      ],
      response_format: { type: 'json_object' },
      max_tokens: 32,
    }),
  });

  if (!response.ok) {
    console.error(`FAIL  AI provider returned HTTP ${response.status}.`);
    process.exit(1);
  }

  const payload = await response.json();
  const content = payload?.choices?.[0]?.message?.content || '';
  const usable = typeof content === 'string' && /"ok"\s*:\s*true/.test(content);
  console.log(`${usable ? 'PASS' : 'FAIL'}  AI provider connectivity and JSON mode (${model}).`);
  process.exit(usable ? 0 : 1);
} catch (error) {
  console.error(`FAIL  AI provider request failed: ${error instanceof Error ? error.message : error}`);
  process.exit(1);
}
