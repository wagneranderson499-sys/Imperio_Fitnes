import React from 'react';
import {createRoot} from 'react-dom/client';
import AdminHomePage from './features/admin-home/AdminHomePage';
import './styles.css';
function App(){return <main><h1>IMPÉRIO ACADEMIA</h1><p>Base compartilhada — PostgreSQL local + API Fastify.</p><p>Adriana, Wagner, Igor e Janilson implementarão as telas seguindo os contratos em docs/.</p></main>}
const path = window.location.pathname.replace(/\/$/, '');
const demo = new URLSearchParams(window.location.search).get('demo') === '1';
if (path === '/admin/home/demo' && !demo) window.location.replace('/admin/home');
createRoot(document.getElementById('root')!).render(
  <React.StrictMode>{['/admin/home', '/admin-home.html', '/admin/home/demo', '/admin/portal', '/admin-portal.html'].includes(path) ? <AdminHomePage demo={demo} /> : <App />}</React.StrictMode>,
);
