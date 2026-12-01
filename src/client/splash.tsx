import './index.css';

import { requestExpandedMode } from '@devvit/web/client';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

export const Splash = () => (
  <div className="flex h-full flex-col items-center justify-center gap-4 bg-[#0E1A2B] text-[#E9EEF5]">
    <h1 className="text-3xl font-bold">Snip</h1>
    <button
      className="h-11 rounded-full bg-[#FF7A1A] px-6 font-semibold text-[#0E1A2B]"
      onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
    >
      Play
    </button>
  </div>
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
