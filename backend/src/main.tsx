import React from 'react';
import {createRoot} from 'react-dom/client';
import './styles.css';
function App(){return <main><h1>IMPÉRIO ACADEMIA</h1><p>Base compartilhada — PostgreSQL local + API Fastify.</p><p>Adriana, Wagner, Igor e Janilson implementarão as telas seguindo os contratos em docs/.</p></main>}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
