import assert from 'node:assert/strict';
import test from 'node:test';

const PROXY_KEY = '^/api(/|$)';

test('vite config defines ^/api(/|$) proxy targeting 127.0.0.1:5000 by default', async () => {
  delete process.env.VITE_API_TARGET;
  const { default: config } = await import(`../vite.config.js?default=${Date.now()}`);
  const rule = config.server?.proxy?.[PROXY_KEY];

  assert.ok(rule, `Expected proxy rule ${PROXY_KEY}`);
  assert.equal(rule.target, 'http://127.0.0.1:5000');
  assert.equal(rule.changeOrigin, true);
});

test('proxy regex matches /api endpoints without intercepting /api-docs', () => {
  const matcher = new RegExp(PROXY_KEY);

  assert.equal(matcher.test('/api'), true);
  assert.equal(matcher.test('/api/health'), true);
  assert.equal(matcher.test('/api/docs'), true);
  assert.equal(matcher.test('/api/v1/projects'), true);

  assert.equal(matcher.test('/api-docs'), false);
  assert.equal(matcher.test('/api-docs/api/health'), false);
  assert.equal(matcher.test('/'), false);
});

test('vite config honors VITE_API_TARGET override', async () => {
  const previous = process.env.VITE_API_TARGET;
  process.env.VITE_API_TARGET = 'http://127.0.0.1:5001';

  try {
    const { default: config } = await import(`../vite.config.js?override=${Date.now()}`);
    assert.equal(config.server?.proxy?.[PROXY_KEY]?.target, 'http://127.0.0.1:5001');
  } finally {
    if (previous === undefined) delete process.env.VITE_API_TARGET;
    else process.env.VITE_API_TARGET = previous;
  }
});
