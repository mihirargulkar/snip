import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CaretUp,
  Check,
  Plus,
  Trophy,
  X,
} from '@phosphor-icons/react';
import { showLoginPrompt, showToast } from '@devvit/web/client';
import type { GalleryEntry, Me, StateResponse } from '../../shared/types';
import { getGallery, postModerate, postVote } from '../api';
import { Count } from '../components/Count';
import { FlakeView } from '../components/FlakeView';
import { Mascot } from '../components/Mascot';

type Sort = 'top' | 'new' | 'pending';
type Props = {
  state: StateResponse;
  onBack: () => void;
  onMakeOwn: () => void;
};
const LABEL: Record<Sort, string> = {
  top: 'Top',
  new: 'New',
  pending: 'Pending',
};

type TileProps = { e: GalleryEntry; me: Me | null };

const VoteButton = ({
  e,
  me,
  open,
  busy,
  onVote,
  wide,
}: TileProps & {
  open: boolean;
  busy: boolean;
  onVote: (e: GalleryEntry) => void;
  wide?: boolean;
}) => {
  const mine = e.userName === me?.username;
  return (
    <button
      className={`inline-flex min-h-11 items-center justify-center gap-1 rounded-full px-3 text-sm font-bold tabular-nums transition-colors ${
        e.votedByMe
          ? 'bg-[var(--accent)] text-white'
          : 'bg-[var(--bg-3)] text-[var(--ink)] shadow-[inset_0_0_0_1.5px_var(--line)]'
      } ${wide ? 'min-w-24' : ''}`}
      aria-pressed={e.votedByMe}
      aria-label={`Upvote cut-out by u/${e.userName}, ${e.votes} votes`}
      disabled={mine || e.votedByMe || !open || busy}
      onClick={() => onVote(e)}
    >
      <CaretUp size={14} weight="fill" aria-hidden />
      <Count value={e.votes} duration={450} />
    </button>
  );
};

const ModTools = ({
  e,
  me,
  onModerate,
}: TileProps & {
  onModerate: (e: GalleryEntry, s: 'approved' | 'removed') => void;
}) =>
  me?.isMod ? (
    <div className="absolute right-2 top-2 flex gap-1">
      <button
        className="grid h-8 w-8 place-items-center rounded-full bg-[var(--bg)]/80 text-[var(--ink)] disabled:opacity-40"
        aria-label={`Approve cut-out by u/${e.userName}`}
        disabled={e.status === 'approved'}
        onClick={() => onModerate(e, 'approved')}
      >
        <Check size={14} weight="bold" aria-hidden />
      </button>
      <button
        className="grid h-8 w-8 place-items-center rounded-full bg-[var(--bg)]/80 text-[var(--ink)] disabled:opacity-40"
        aria-label={`Remove cut-out by u/${e.userName}`}
        disabled={e.status === 'removed'}
        onClick={() => onModerate(e, 'removed')}
      >
        <X size={14} weight="bold" aria-hidden />
      </button>
    </div>
  ) : null;

const StatusChip = ({ e, me }: TileProps) =>
  !me?.isMod && e.status === 'pending' && e.userName === me?.username ? (
    <span className="absolute left-2 top-2 rounded-full bg-[var(--bg)] px-2 py-0.5 text-[11px] font-bold text-[var(--ink-dim)]">
      Waiting for a mod
    </span>
  ) : me?.isMod && e.status !== 'pending' ? (
    <span
      className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[11px] font-bold ${
        e.status === 'approved'
          ? 'bg-[var(--accent)] text-white'
          : 'bg-[var(--bg)] text-[var(--ink-dim)]'
      }`}
    >
      {e.status === 'approved' ? 'Approved' : 'Removed'}
    </span>
  ) : null;

export const GalleryScreen = ({ state, onBack, onMakeOwn }: Props) => {
  const { me, day } = state;
  const [sort, setSort] = useState<Sort>('top');
  const [entries, setEntries] = useState<GalleryEntry[] | null>(null);
  const [pending, setPending] = useState<string | null>(null);

  useEffect(() => {
    let current = true; // a slow response for a tab you've left must not land on the new one
    getGallery(sort)
      .then((r) => current && setEntries(r.entries))
      .catch((e: unknown) => {
        if (!current) return;
        setEntries([]); // not "Loading…" forever
        showToast(e instanceof Error ? e.message : 'Could not load the gallery');
      });
    return () => {
      current = false;
    };
  }, [sort]);

  const patch = (id: string, change: Partial<GalleryEntry>) =>
    setEntries(
      (list) =>
        list?.map((e) => (e.id === id ? { ...e, ...change } : e)) ?? null
    );

  const vote = async (e: GalleryEntry) => {
    if (!me) return showLoginPrompt();
    setPending(e.id);
    try {
      const { votes } = await postVote(e.id);
      patch(e.id, { votes, votedByMe: true });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not vote');
    } finally {
      setPending(null);
    }
  };

  const moderate = async (e: GalleryEntry, status: 'approved' | 'removed') => {
    try {
      const { entry } = await postModerate(e.id, status);
      patch(e.id, { status: entry.status });
      showToast(
        status === 'approved'
          ? 'Approved: the top-voted approved cut-out runs tomorrow'
          : 'Removed'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update');
    }
  };

  const make = () => (me ? onMakeOwn() : showLoginPrompt());
  const tabs: Sort[] = me?.isMod ? ['top', 'new', 'pending'] : ['top', 'new'];
  // the front-runner gets the hero card on the Top view
  const leader =
    sort === 'top'
      ? (entries?.find((e) => e.status !== 'removed' && e.votes > 0) ?? null)
      : null;
  const rest = leader ? entries?.filter((e) => e !== leader) : entries;

  return (
    <div className="mx-auto flex h-full max-w-md flex-col px-4 pb-4 pt-3">
      <header className="flex items-center gap-3">
        <button
          className="btn btn-ghost !px-3"
          onClick={onBack}
          aria-label="Back"
        >
          <ArrowLeft size={16} weight="bold" aria-hidden />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-extrabold leading-tight">Gallery</h1>
          <p className="text-xs text-[var(--ink-dim)]">
            Snip #{day.n} · made by players
          </p>
        </div>
        <button
          className="btn btn-primary !px-4 text-sm"
          onClick={make}
          disabled={!day.open}
        >
          <span className="inline-flex items-center gap-1">
            <Plus size={16} weight="bold" aria-hidden /> Make
          </span>
        </button>
      </header>

      {!day.open && (
        <p className="mt-3 rounded-xl bg-[var(--bg-2)] px-3 py-2 text-center text-xs">
          This gallery has closed.
        </p>
      )}

      {/* one segmented control */}
      <div
        className="mt-3 flex rounded-full bg-[var(--bg-2)] p-1"
        role="tablist"
      >
        {tabs.map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={sort === t}
            className={`min-h-9 flex-1 rounded-full text-sm font-bold transition-colors ${
              sort === t
                ? 'bg-[var(--bg-3)] text-[var(--ink)] shadow-sm'
                : 'text-[var(--ink-dim)]'
            }`}
            onClick={() => {
              if (t === sort) return;
              setEntries(null); // show loading, not the old tab's list
              setSort(t);
            }}
          >
            {LABEL[t]}
          </button>
        ))}
      </div>

      <main className="mt-3 min-h-0 flex-1 overflow-y-auto pb-2">
        {entries === null ? (
          <p className="mt-10 text-center text-sm text-[var(--ink-dim)]">
            Loading…
          </p>
        ) : entries.length === 0 ? (
          <div className="mt-12 flex flex-col items-center gap-3 text-center">
            <Mascot className="h-14 w-14" />
            <p className="font-bold">
              {sort === 'pending'
                ? 'Nothing waiting for review'
                : 'No cut-outs yet'}
            </p>
            {sort !== 'pending' && day.open && (
              <>
                <p className="max-w-[240px] text-sm text-[var(--ink-dim)]">
                  Make one and it could be tomorrow’s puzzle, with your name on
                  it.
                </p>
                <button className="btn btn-primary" onClick={make}>
                  Make the first one
                </button>
              </>
            )}
          </div>
        ) : (
          <>
            {leader && (
              <article
                className={`relative mb-3 flex items-center gap-4 rounded-3xl bg-[var(--bg-2)] p-4 ${leader.status === 'removed' ? 'opacity-40' : ''}`}
              >
                <FlakeView
                  flake={leader.flake}
                  className="mat h-28 w-28 flex-none rounded-2xl p-2"
                  label={`Leading cut-out by u/${leader.userName}`}
                />
                <div className="min-w-0 flex-1">
                  <p className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent)]">
                    <Trophy size={14} weight="fill" aria-hidden /> Front-runner
                  </p>
                  <p className="mt-0.5 truncate font-bold">
                    u/{leader.userName}
                  </p>
                  <p className="mt-1 text-xs leading-snug text-[var(--ink-dim)]">
                    {leader.status === 'approved'
                      ? 'Approved and leading: set to be tomorrow’s Snip.'
                      : 'Leading the vote. A mod’s approval makes it eligible to be tomorrow’s Snip.'}
                  </p>
                  <div className="mt-2">
                    <VoteButton
                      e={leader}
                      me={me}
                      open={day.open}
                      busy={pending === leader.id}
                      onVote={vote}
                      wide
                    />
                  </div>
                </div>
                <StatusChip e={leader} me={me} />
                <ModTools e={leader} me={me} onModerate={moderate} />
              </article>
            )}
            <ul className="grid grid-cols-2 gap-3">
              {rest?.map((e) => (
                <li
                  key={e.id}
                  className={`relative flex flex-col rounded-3xl bg-[var(--bg-2)] p-3 ${e.status === 'removed' ? 'opacity-40' : ''}`}
                >
                  <FlakeView
                    flake={e.flake}
                    className="mat aspect-square w-full rounded-2xl p-2"
                    label={`Cut-out by u/${e.userName}`}
                  />
                  <div className="mt-2 flex items-center gap-2">
                    <p className="min-w-0 flex-1 truncate text-xs text-[var(--ink-dim)]">
                      u/{e.userName}
                    </p>
                    <VoteButton
                      e={e}
                      me={me}
                      open={day.open}
                      busy={pending === e.id}
                      onVote={vote}
                    />
                  </div>
                  <StatusChip e={e} me={me} />
                  <ModTools e={e} me={me} onModerate={moderate} />
                </li>
              ))}
            </ul>
          </>
        )}
      </main>
    </div>
  );
};
