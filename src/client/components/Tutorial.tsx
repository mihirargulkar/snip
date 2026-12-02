import { useState, type ReactNode } from 'react';
import { ArrowRight } from '@phosphor-icons/react';
import { CURATED } from '../../shared/curated';
import { pieces } from '../../shared/scissors';
import {
  foldName,
  pointInPolygon,
  type Flake,
  type FoldK,
  type Pt,
} from '../../shared/geometry';
import { FlakeView } from './FlakeView';
import { Paper } from './Paper';

// Tutorial and fold cards draw with the real paper components, so what they show is what players use.
// The example: half a diamond, cut from the fold out to a point and back to the fold (2 snips).
const PATH: Pt[] = [
  [0, 0.75],
  [0.625, 0],
  [0, -0.75],
];
const PIECES = pieces(PATH, 1)!;
const INSIDE = pointInPolygon([0.2, 0], PIECES[0]) ? 0 : 1;
const KEPT: Flake = { k: 1, cuts: [PIECES[INSIDE === 0 ? 1 : 0]] };
const noop = () => undefined;
const folded = (f: Flake) => (
  <Paper k={f.k} cuts={f.cuts} path={[]} split={null} onTap={noop} disabled />
);

type Card = { title: string; text: string; art: ReactNode };

const TUTORIAL: Card[] = [
  {
    title: 'Snip from an edge',
    text: 'The paper is folded in half. Tap an edge or the fold to start the scissors, then tap grid points: each tap is one straight snip.',
    art: (
      <Paper
        k={1}
        cuts={[]}
        path={PATH.slice(0, 2)}
        split={null}
        onTap={noop}
        disabled
      />
    ),
  },
  {
    title: 'Keep a piece',
    text: 'When the scissors reach an edge, the paper splits in two. Tap the piece to keep; the other falls away.',
    art: (
      <Paper
        k={1}
        cuts={[]}
        path={PATH}
        split={PIECES}
        keepHint={INSIDE}
        onTap={noop}
        disabled
      />
    ),
  },
  {
    title: 'Unfold and match',
    text: 'Unfold to see the whole shape, mirrored across the fold. Match the target in as few snips as you can: every puzzle has a par. 3 unfolds; your best counts.',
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

// One sample cut per fold, chosen so the unfolded result shows how that fold repeats things.
const SAMPLE: Record<string, { flake: Flake; text: string }> = {
  1: {
    flake: KEPT,
    text: 'Folded once. What you cut on the right half is mirrored onto the left, so your cut appears twice.',
  },
  chain: {
    flake: CURATED[13]!,
    text: 'A strip folded back and forth like an accordion. Your cut repeats along the strip in mirrored pairs, and shapes that touch the folds stay linked, like paper dolls.',
  },
  2: {
    flake: {
      k: 2,
      cuts: [
        [
          [-0.1, -0.1],
          [0.3, -0.1],
          [-0.1, 0.3],
        ],
        [
          [0.55, 0.55],
          [0.75, 0.55],
          [0.75, 0.75],
          [0.55, 0.75],
        ],
      ],
    },
    text: 'Folded twice into a square. Your cut repeats 4 times, mirrored across both folds. A cut at the folded corner becomes a hole in the middle.',
  },
  4: {
    flake: {
      k: 4,
      cuts: [
        [
          [1.1, 0.15],
          [0.75, 0.3],
          [1.1, 0.45],
        ],
        [
          [0.55, 0.1],
          [0.65, 0.2],
          [0.55, 0.3],
          [0.45, 0.2],
        ],
      ],
    },
    text: 'Folded three times into a thin wedge. Your cut repeats 8 times around the center, like a flower or a star.',
  },
  6: {
    flake: CURATED[2]!,
    text: 'The classic snowflake fold: a thin 60° wedge. Your cut repeats 12 times around the center.',
  },
};

/** A stack of full-screen coach cards: art on the mat, a title, a sentence, Next / done. */
const CoachCards = ({
  cards,
  doneLabel,
  onDone,
}: {
  cards: Card[];
  doneLabel: string;
  onDone: () => void;
}) => {
  const [step, setStep] = useState(0);
  const c = cards[step]!;
  const last = step === cards.length - 1;
  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center bg-[var(--bg)] px-5"
      role="dialog"
      aria-modal
      aria-labelledby="coach-title"
    >
      <div className="flex w-full max-w-sm flex-col">
        <div
          key={step}
          className="mat pop-in h-[min(48vh,340px)] w-full rounded-3xl p-4"
        >
          {c.art}
        </div>
        {cards.length > 1 && (
          <div className="mt-4 flex justify-center gap-1.5" aria-hidden>
            {cards.map((_, i) => (
              <span
                key={i}
                className={`h-1.5 rounded-full transition-all ${i === step ? 'w-5 bg-[var(--ink)]' : 'w-1.5 bg-[var(--line)]'}`}
              />
            ))}
          </div>
        )}
        <h2 id="coach-title" className="mt-4 text-xl font-extrabold">
          {c.title}
        </h2>
        <p className="mt-1 text-[15px] leading-snug text-[var(--ink-dim)]">
          {c.text}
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
            {last ? doneLabel : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
};

/** First-play walkthrough: three cards. */
export const Tutorial = ({ onDone }: { onDone: () => void }) => (
  <CoachCards cards={TUTORIAL} doneLabel="Start snipping" onDone={onDone} />
);

/** How one fold works: the folded paper with a sample cut, next to what it unfolds into. */
export const FoldHint = ({ k, onDone }: { k: FoldK; onDone: () => void }) => {
  const s = SAMPLE[String(k)]!;
  const art = (
    <div className="flex h-full items-center gap-2">
      <div className="h-full min-w-0 flex-1">{folded(s.flake)}</div>
      <ArrowRight
        size={22}
        weight="bold"
        className="flex-none opacity-70"
        aria-hidden
      />
      <FlakeView
        flake={s.flake}
        animateUnfold
        className="aspect-square min-w-0 flex-[1.4]"
        label={`${foldName(k)}, unfolded`}
      />
    </div>
  );
  return (
    <CoachCards
      cards={[{ title: foldName(k), text: s.text, art }]}
      doneLabel="Got it"
      onDone={onDone}
    />
  );
};
