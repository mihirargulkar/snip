import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

export const App = () => (
  <div className="flex h-full items-center justify-center bg-[#0E1A2B] text-[#E9EEF5]">
    <h1 className="text-3xl font-bold">Snip</h1>
  </div>
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
