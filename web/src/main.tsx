import '@fontsource-variable/schibsted-grotesk';
import './styles.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { Recover } from './Recover.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Recover><App /></Recover>
  </StrictMode>,
);
