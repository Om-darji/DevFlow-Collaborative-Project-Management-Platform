import assert from 'node:assert/strict';
import http from 'node:http';
import { PassThrough } from 'node:stream';
import test from 'node:test';

process.env.NODE_ENV = 'test';
const { default: app, createApp } = await import('../src/app.js');

function requestApp(targetApp, method, url, headers = {}) {
  return new Promise((resolve, reject) => {
    const socket = new PassThrough();
    socket.remoteAddress = '127.0.0.1';

    const req = new http.IncomingMessage(socket);
    req.method = method;
    req.url = url;
    req.headers = { host: 'localhost', ...headers };

    const res = new http.ServerResponse(req);
    const chunks = [];
    socket.on('data', (chunk) => chunks.push(chunk));
    res.on('error', reject);
    res.on('finish', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      const headerEnd = raw.indexOf('\r\n\r\n');
      const rawBody = headerEnd === -1 ? '' : raw.slice(headerEnd + 4);
      resolve({
        status: res.statusCode,
        headers: res.getHeaders(),
        body: rawBody ? JSON.parse(rawBody) : null
      });
    });

    res.assignSocket(socket);
    targetApp(req, res);
  });
}

test('GET /api/docs returns API documentation summary with schemas and error examples', async () => {
  const res = await requestApp(app, 'GET', '/api/docs');

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.basePath, '/api');
  assert.ok(res.body.data.conventions);
  assert.ok(res.body.data.errorExamples?.notFound);
  assert.deepEqual(
    res.body.data.endpoints.map((ep) => `${ep.method} ${ep.path}`),
    ['GET /', 'GET /api/v1/health', 'GET /api/health', 'GET /api/docs']
  );
  for (const endpoint of res.body.data.endpoints) {
    assert.ok('auth' in endpoint);
    assert.ok('requestSchema' in endpoint);
    assert.ok(endpoint.successExample);
  }
});

test('GET /api/v1/health and GET /api/health return healthy status', async () => {
  for (const path of ['/api/v1/health', '/api/health']) {
    const res = await requestApp(app, 'GET', path);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.status, 'healthy');
  }
});

test('GET /api-docs on backend returns 404', async () => {
  const res = await requestApp(app, 'GET', '/api-docs');

  assert.equal(res.status, 404);
  assert.equal(res.body.success, false);
});

test('CORS reflects single configured CLIENT_URL origin and rejects unlisted origins', async () => {
  const allowed = await requestApp(app, 'GET', '/api/docs', { origin: 'http://localhost:5173' });
  assert.equal(allowed.status, 200);
  assert.equal(allowed.headers['access-control-allow-origin'], 'http://localhost:5173');
  assert.equal(allowed.headers['access-control-allow-credentials'], 'true');

  const blocked = await requestApp(app, 'GET', '/api/docs', { origin: 'https://unlisted.example.com' });
  assert.equal(blocked.headers['access-control-allow-origin'], undefined);
});

test('CORS allows each origin from a comma-separated CLIENT_URL list and rejects unlisted origins', async () => {
  const multiOriginApp = createApp({
    clientUrl: 'https://app.devflow.example.com, https://admin.devflow.example.com'
  });

  const first = await requestApp(multiOriginApp, 'GET', '/api/docs', {
    origin: 'https://app.devflow.example.com'
  });
  assert.equal(first.status, 200);
  assert.equal(first.headers['access-control-allow-origin'], 'https://app.devflow.example.com');
  assert.equal(first.headers['access-control-allow-credentials'], 'true');

  const second = await requestApp(multiOriginApp, 'GET', '/api/docs', {
    origin: 'https://admin.devflow.example.com'
  });
  assert.equal(second.status, 200);
  assert.equal(second.headers['access-control-allow-origin'], 'https://admin.devflow.example.com');

  const unlisted = await requestApp(multiOriginApp, 'GET', '/api/docs', {
    origin: 'https://evil.example.com'
  });
  assert.equal(unlisted.headers['access-control-allow-origin'], undefined);
});
