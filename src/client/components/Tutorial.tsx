import { useState } from 'react';
import { outlineToCut } from '../../shared/cut';
import type { Flake, Pt } from '../../shared/geometry';
import { FlakeView } from './FlakeView';
import { Paper } from './Paper';

// The tutorial draws with the real paper component, so what it shows is exactly what players use.
const HALF: Pt[] = [
  [0, -0.75],
  [0.6, 0],
  [0, 0.75],
];
const KEPT: Flake = {
  k: 1,
  cuts: [outlineToCut({ pts: HALF, keep: 'in' }, 1)],
};
const noop = () => undefined;

const STEPS = [
  {
    title: 'Draw half the shape',
    text: 'The paper is folded in half. Tap corners to outline the right half of the shape against the dashed fold, then tap the first dot to close it.',
    art: (
      <Paper
        k={1}
        cuts={[]}
        corners={[]}
        closing={null}
        draft={HALF}
        onCorner={noop}
        onMoveCorner={noop}
        disabled
      />
    ),
  },
  {
    title: 'Keep a side',
    text: 'Tap inside your outline to keep it (or outside to keep the rest). The other side gets snipped away.',
    art: (
      <Paper
        k={1}
        cuts={KEPT.cuts}
        corners={[HALF]}
        closing={null}
        draft={[]}
        onCorner={noop}
        onMoveCorner={noop}
        disabled
      />
    ),
  },
  {
    title: 'Unfold and match',
    text: 'Unfold to see the whole shape, mirrored across the fold. Match the target: 3 unfolds, your best counts. Lock it in to see your score.',
    art: (
      <FlakeView
        flake={KEPT}
        animateUnfold
        className="h-full w-full"
        label="The half-diamond unfolds into a diamond"
      />
    ),
  },
];

/** First-play walkthrough: three cards, each drawn with the real paper. */
export const Tutorial = ({ onDone }: { onDone: () => void }) => {
  const [step, setStep] = useState(0);
  const s = STEPS[step]!;
  const last = step === STEPS.length - 1;
  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center bg-[var(--bg)] px-5"
      role="dialog"
      aria-modal
      aria-labelledby="tut-title"
    >
      <div className="flex w-full max-w-sm flex-col">
        <div
          key={step}
          className="mat pop-in h-[min(48vh,340px)] w-full rounded-3xl p-4"
        >
          {s.art}
        </div>
        <div className="mt-4 flex justify-center gap-1.5" aria-hidden>
          {STEPS.map((_, i) => (
            <span
              key={i}
              className={`h-1.5 rounded-full transition-all ${i === step ? 'w-5 bg-[var(--ink)]' : 'w-1.5 bg-[var(--line)]'}`}
            />
          ))}
        </div>
        <h2 id="tut-title" className="mt-4 text-xl font-extrabold">
          {s.title}
        </h2>
        <p className="mt-1 text-[15px] leading-snug text-[var(--ink-dim)]">
          {s.text}
        </p>
        <div className="mt-6 flex gap-2">
          {!last && (
            <button className="btn btn-ghost" onClick={onDone}>
              Skip
            </button>
          )}
          <button
            className="btn btn-primary flex-1"
            onClick={() => (last ? onDone() : setStep(step + 1))}
          >
            {last ? 'Start snipping' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
};
