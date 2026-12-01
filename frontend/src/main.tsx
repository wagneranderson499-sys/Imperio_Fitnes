import React from 'react';
import {createRoot} from 'react-dom/client';
import AdminHomePage from './features/admin-home/AdminHomePage';
import './styles.css';
function App(){return <main><h1>IMPÉRIO ACADEMIA</h1><p>Base compartilhada — PostgreSQL local + API Fastify.</p><p>Adriana, Wagner, Igor e Janilson implementarão as telas seguindo os contratos em docs/.</p></main>}
const path = window.location.pathname.replace(/\/$/, '');
const demo = import.meta.env.DEV && path === '/admin/home/demo';
createRoot(document.getElementById('root')!).render(
  <React.StrictMode>{path === '/admin/home' || path === '/admin-home.html' || demo ? <AdminHomePage demo={demo} /> : <App />}</React.StrictMode>,
);
