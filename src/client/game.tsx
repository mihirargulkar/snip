import './index.css';

import { StrictMode, useEffect, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { StateResponse } from '../shared/types';
import { showToast } from '@devvit/web/client';
import { getState } from './api';
import { CutScreen } from './screens/CutScreen';
import { FreeCutScreen } from './screens/FreeCutScreen';
import { GalleryScreen } from './screens/GalleryScreen';
import { ResultScreen } from './screens/ResultScreen';

type Screen = 'cut' | 'result' | 'free' | 'gallery';

export const App = () => {
  const [state, setState] = useState<StateResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [screen, setScreen] = useState<Screen>('cut');

  // `quiet`: a refresh behind a screen already showing; if it fails, keep what's there
  const load = (quiet = false) =>
    getState()
      .then((s) => {
        setState(s);
        // the puzzle screen gives way to the results when the play is done; a detour (gallery, make
        // your own) stays put, and its back button goes to the results
        setScreen((now) =>
          now === 'cut' || now === 'result'
            ? s.me?.play?.finished
              ? 'result'
              : 'cut'
            : now
        );
      })
      .catch((e: unknown) => {
        if (quiet) return showToast('Could not refresh today’s stats');
        setError(e instanceof Error ? e.message : 'Could not load Snip');
      });

  useEffect(() => {
    void load();
  }, []);

  if (error) return <Centered>{error}</Centered>;
  if (!state) return <Centered>Unfolding…</Centered>;
  const play = state.me?.play;
  if (screen === 'result' && play?.finished)
    return (
      <div className="screen-in h-full">
        <ResultScreen
          state={state}
          play={play}
          onMakeOwn={() => setScreen('free')}
          onGallery={() => setScreen('gallery')}
        />
      </div>
    );
  const back = () => setScreen(play?.finished ? 'result' : 'cut');
  return (
    <>
      {/* an unfinished puzzle stays mounted (hidden) during a detour, so cuts, unfolds and the clock survive */}
      {!play?.finished && (
        <div className={screen === 'cut' ? 'screen-in h-full' : 'hidden'}>
          <CutScreen
            state={state}
            onFinished={(done) => {
              // straight to the results with the play we have; the day's stats catch up behind it
              setState((s) => s && { ...s, me: s.me && { ...s.me, play: done } });
              setScreen('result');
              void load(true);
            }}
            onGallery={() => setScreen('gallery')}
          />
        </div>
      )}
      {screen === 'free' && (
        <div className="screen-in h-full">
          <FreeCutScreen
            state={state}
            onGallery={() => setScreen('gallery')}
            onBack={back}
            onSubmitted={(id) =>
              setState({
                ...state,
                me: state.me && { ...state.me, submittedFlakeId: id },
              })
            }
          />
        </div>
      )}
      {screen === 'gallery' && (
        <div className="screen-in h-full">
          <GalleryScreen
            state={state}
            onBack={back}
            onMakeOwn={() => setScreen('free')}
          />
        </div>
      )}
    </>
  );
};

const Centered = ({ children }: { children: ReactNode }) => (
  <div className="flex h-full items-center justify-center p-6 text-center text-[var(--ink-dim)]">
    {children}
  </div>
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
