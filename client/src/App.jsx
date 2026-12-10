import { useEffect, useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';

const FALLBACK_ENDPOINTS = [
  { method: 'GET', path: '/', description: 'API welcome message' },
  { method: 'GET', path: '/api/health', description: 'API health status' },
  { method: 'GET', path: '/api/docs', description: 'API documentation summary' }
];

function Layout({ children }) {
  return (
    <main className="shell">
      <nav className="nav">
        <Link className="brand" to="/">◈ DevFlow</Link>
        <div className="nav-links">
          <Link className="nav-link" to="/api-docs">API Docs</Link>
          <span className="nav-note">Team workspace</span>
        </div>
      </nav>
      {children}
      <footer>DevFlow · Collaborative Project Management Platform</footer>
    </main>
  );
}

function Home() {
  return (
    <Layout>
      <section className="hero">
        <p className="eyebrow">COLLABORATE · PLAN · DELIVER</p>
        <h1>Make teamwork<br /><span>flow naturally.</span></h1>
        <p className="intro">A shared workspace for projects, tasks and teams. Built collaboratively by our student engineering team.</p>
        <div className="actions">
          <a
            className="primary"
            href="https://github.com/rajan9test/DevFlow-Collaborative-Project-Management-Platform/issues"
            target="_blank"
            rel="noopener noreferrer"
          >
            Explore student issues
          </a>
          <Link className="secondary" to="/api-docs">API documentation</Link>
        </div>
      </section>
      <section className="cards">
        <article><b>01 / PLAN</b><h2>Organize projects</h2><p>Bring work, people and priorities into one place.</p></article>
        <article><b>02 / TRACK</b><h2>Move work forward</h2><p>Break projects into actionable tasks and milestones.</p></article>
        <article><b>03 / LEARN</b><h2>Build together</h2><p>Practice real GitHub collaboration through student-owned issues.</p></article>
      </section>
    </Layout>
  );
}

function ApiDocs() {
  const [endpoints, setEndpoints] = useState(FALLBACK_ENDPOINTS);
  const [health, setHealth] = useState({ status: 'checking', message: 'Checking API...' });

  useEffect(() => {
    const controller = new AbortController();

    async function loadApiInfo() {
      try {
        const [healthRes, docsRes] = await Promise.all([
          fetch('/api/health', { signal: controller.signal }),
          fetch('/api/docs', { signal: controller.signal })
        ]);

        if (healthRes.ok) {
          const healthJson = await healthRes.json();
          setHealth({
            status: healthJson?.data?.status || 'healthy',
            message: healthJson?.message || 'DevFlow API is running'
          });
        } else {
          setHealth({ status: 'unavailable', message: `API returned HTTP ${healthRes.status}` });
        }

        if (docsRes.ok) {
          const docsJson = await docsRes.json();
          if (Array.isArray(docsJson?.data?.endpoints)) {
            setEndpoints(docsJson.data.endpoints);
          }
        }
      } catch (err) {
        if (err.name !== 'AbortError') {
          setHealth({ status: 'offline', message: 'API server is unreachable on /api' });
        }
      }
    }

    loadApiInfo();
    return () => controller.abort();
  }, []);

  return (
    <Layout>
      <section className="hero">
        <p className="eyebrow">REST API · /api</p>
        <h1>API<br /><span>documentation.</span></h1>
        <p className="intro">
          Backend endpoints are served under <code>/api</code> and proxied to the Express server during development.
        </p>
        <div className="actions">
          <Link className="primary" to="/">Back to home</Link>
          <a className="secondary" href="/api/health" target="_blank" rel="noopener noreferrer">
            Check /api/health
          </a>
        </div>
        <p className="api-status">
          API status: <strong>{health.status}</strong> — {health.message}
        </p>
      </section>
      <section className="cards">
        {endpoints.map((ep) => (
          <article key={`${ep.method}-${ep.path}`}>
            <b>{ep.method}</b>
            <h2><code>{ep.path}</code></h2>
            <p>{ep.description}</p>
          </article>
        ))}
      </section>
    </Layout>
  );
}

function NotFound() {
  return (
    <Layout>
      <section className="hero">
        <p className="eyebrow">404 · NOT FOUND</p>
        <h1>Page not<br /><span>found.</span></h1>
        <p className="intro">The requested route does not exist in this workspace.</p>
        <div className="actions">
          <Link className="primary" to="/">Return home</Link>
          <Link className="secondary" to="/api-docs">API documentation</Link>
        </div>
      </section>
    </Layout>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/api-docs" element={<ApiDocs />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}