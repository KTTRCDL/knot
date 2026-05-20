import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/tokens.css';
import './styles/theme-light.css';
import './styles/theme-dark.css';
import './styles/typography.css';
import './styles/popovers.css';
import './styles/math.css';
import './styles/footnotes.css';
import './styles/mermaid.css';
import './styles/code.css';
import './styles/tables.css';
import './styles/tasks.css';
import './styles/frontmatter.css';
import { syncThemeMenuToStore } from './menu/themeMenuSync';

// Sync frontend theme changes back to the native menu registry.
syncThemeMenuToStore();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
