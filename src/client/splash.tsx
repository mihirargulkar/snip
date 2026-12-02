import './index.css';

import { requestExpandedMode } from '@devvit/web/client';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { foldName } from '../shared/geometry';
import type { StateResponse } from '../shared/types';
import { getState } from './api';
import { FlakeView } from './components/FlakeView';
import { Mascot } from './components/Mascot';

export const Splash = () => {
  const [state, setState] = useState<StateResponse | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    getState()
      .then(setState)
      .catch(() => setError(true));
  }, []);

  const play = state?.me?.play;
  const label = play?.finished ? `You scored ${play.best}% · see results` : play ? 'Keep snipping' : 'Play';

  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 overflow-hidden px-4 py-3 text-center">
      <div className="flex items-center gap-2">
        <Mascot className="h-9 w-9" />
        <span className="text-2xl font-black tracking-tight">Snip</span>
      </div>
      {state ? (
        <>
          <div className="mat relative flex min-h-0 w-full flex-1 items-center justify-center rounded-3xl p-3">
            <FlakeView
              flake={state.day.target}
              className={`aspect-square h-full max-h-56 ${typeof state.day.target.k === 'number' && state.day.target.k > 1 ? 'spin-slow' : ''}`}
              label="Today's cut-out"
            />
          </div>
          <div className="pop-in">
            <p className="text-sm font-bold">
              #{state.day.n} · {foldName(state.day.target.k)}
              {state.day.makerName ? ` · by u/${state.day.makerName}` : ''}
            </p>
            <p className="text-xs text-[var(--ink-dim)]">
              Fold it. Cut it. Match it. · {state.players} snipped
            </p>
          </div>
        </>
      ) : (
        <p className="flex-1 content-center text-sm text-[var(--ink-dim)]">
          {error ? 'Fold the paper. Make your cuts. Unfold to match.' : 'Unfolding…'}
        </p>
      )}
      <button className="btn btn-primary w-full max-w-xs" onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}>
        {label}
      </button>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
