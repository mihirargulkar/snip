import { useState, type ReactNode } from 'react';
import { pieces } from '../../shared/scissors';
import { pointInPolygon, type Flake, type Pt } from '../../shared/geometry';
import { FlakeView } from './FlakeView';
import { Paper } from './Paper';

// Tutorial cards draw with the real paper components, so what they show is what players use.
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
    text: 'Unfold to see the whole shape, mirrored across the fold. Not a match? Adjust your cut and try again. Your score is how many unfolds it takes, out of 6.',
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
  // closing fades the whole overlay away before handing back, so the puzzle isn't uncovered in one frame
  const [closing, setClosing] = useState(false);
  const close = () => {
    if (closing) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return onDone();
    setClosing(true);
    setTimeout(onDone, 220);
  };
  // the card being left keeps its art on the mat, fading out under the arriving one
  const [leaving, setLeaving] = useState<number | null>(null);
  const c = cards[step]!;
  const last = step === cards.length - 1;
  const next = () => {
    // with reduced motion there's no fade (and no animationend), so the old card just goes
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      setLeaving(step);
    setStep(step + 1);
  };
  return (
    <div
      className={`fixed inset-0 z-20 flex items-center justify-center bg-[var(--bg)] px-5 ${closing ? 'fade-away' : 'screen-in'}`}
      role="dialog"
      aria-modal
      aria-labelledby="coach-title"
    >
      <div className="flex w-full max-w-sm flex-col">
        {/* the mat stays put between cards; the art on it crossfades (old out, new in, together) */}
        <div className="mat relative h-[min(48vh,340px)] w-full overflow-hidden rounded-3xl">
          {leaving !== null && (
            <div
              key={`out${leaving}`}
              className="coach-out absolute inset-4"
              onAnimationEnd={() => setLeaving(null)}
              aria-hidden
            >
              {cards[leaving]!.art}
            </div>
          )}
          <div key={step} className="coach-in absolute inset-4">
            {c.art}
          </div>
        </div>
        {cards.length > 1 && (
          // one pill that slides from dot to dot (dots 6px on a 18px pitch; the 20px pill centers on its dot)
          <div className="relative mx-auto mt-4 flex w-fit gap-3" aria-hidden>
            {cards.map((_, i) => (
              <span
                key={i}
                className="h-1.5 w-1.5 rounded-full bg-[var(--line)]"
              />
            ))}
            <span
              className="coach-pill absolute left-0 top-0 h-1.5 w-5 rounded-full bg-[var(--ink)]"
              style={{ transform: `translateX(${step * 18 - 7}px)` }}
            />
          </div>
        )}
        {/* every card's words share one slot (the tallest sets its height), so the buttons never jump */}
        <div className="mt-4 grid">
          {cards.map((card, i) => (
            <div
              key={i}
              className={`coach-text [grid-area:1/1] ${i === step ? '' : 'coach-text-off'}`}
              aria-hidden={i !== step}
            >
              <h2
                id={i === step ? 'coach-title' : undefined}
                className="text-xl font-extrabold"
              >
                {card.title}
              </h2>
              <p className="mt-1 text-[15px] leading-snug text-[var(--ink-dim)]">
                {card.text}
              </p>
            </div>
          ))}
        </div>
        <div className="mt-6 flex gap-2">
          {/* Skip folds away on the last card while Next grows into its space */}
          <button
            className="btn btn-ghost coach-skip"
            style={
              last
                ? {
                    maxWidth: 0,
                    minWidth: 0,
                    padding: 0,
                    marginRight: -8,
                    opacity: 0,
                  }
                : undefined
            }
            tabIndex={last ? -1 : undefined}
            aria-hidden={last}
            onClick={close}
          >
            Skip
          </button>
          <button
            className="btn btn-primary flex-1"
            onClick={() => (last ? close() : next())}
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
