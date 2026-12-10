import assert from 'node:assert/strict';
import http from 'node:http';
import { PassThrough } from 'node:stream';
import test from 'node:test';

process.env.NODE_ENV = 'test';
const { default: app } = await import('../src/app.js');

function requestApp(method, url, headers = {}) {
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
    app(req, res);
  });
}

test('GET /api/docs returns API documentation summary', async () => {
  const res = await requestApp('GET', '/api/docs');

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.basePath, '/api');
  assert.deepEqual(
    res.body.data.endpoints.map((ep) => `${ep.method} ${ep.path}`),
    ['GET /', 'GET /api/health', 'GET /api/docs']
  );
});

test('GET /api/health returns healthy status', async () => {
  const res = await requestApp('GET', '/api/health');

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.status, 'healthy');
});

test('GET /api-docs on backend returns 404', async () => {
  const res = await requestApp('GET', '/api-docs');

  assert.equal(res.status, 404);
  assert.equal(res.body.success, false);
});

test('CORS reflects single configured CLIENT_URL origin', async () => {
  const res = await requestApp('GET', '/api/docs', { origin: 'http://localhost:5173' });

  assert.equal(res.status, 200);
  assert.equal(res.headers['access-control-allow-origin'], 'http://localhost:5173');
  assert.equal(res.headers['access-control-allow-credentials'], 'true');
});
