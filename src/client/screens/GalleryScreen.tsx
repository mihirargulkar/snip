import { useEffect, useState } from 'react';
import { ArrowLeft, CaretUp, Check, Plus } from '@phosphor-icons/react';
import { showLoginPrompt, showToast } from '@devvit/web/client';
import type { GalleryEntry, StateResponse } from '../../shared/types';
import { getGallery, postModerate, postVote } from '../api';
import { FlakeView } from '../components/FlakeView';

type Sort = 'top' | 'new' | 'pending';
type Props = { state: StateResponse; onBack: () => void; onMakeOwn: () => void };

export const GalleryScreen = ({ state, onBack, onMakeOwn }: Props) => {
  const { me, day } = state;
  const [sort, setSort] = useState<Sort>('top');
  const [entries, setEntries] = useState<GalleryEntry[] | null>(null);
  const [pending, setPending] = useState<string | null>(null);

  useEffect(() => {
    getGallery(sort)
      .then((r) => setEntries(r.entries))
      .catch((e: unknown) => showToast(e instanceof Error ? e.message : 'Could not load the gallery'));
  }, [sort]);

  const patch = (id: string, change: Partial<GalleryEntry>) =>
    setEntries((list) => list?.map((e) => (e.id === id ? { ...e, ...change } : e)) ?? null);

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
      showToast(status === 'approved' ? 'Approved: the top-voted approved cut-out runs tomorrow' : 'Removed');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update');
    }
  };

  const tabs: Sort[] = me?.isMod ? ['top', 'new', 'pending'] : ['top', 'new'];

  return (
    <div className="mx-auto flex h-full max-w-md flex-col px-4 pb-4 pt-3">
      <header className="flex items-center justify-between">
        <button className="btn btn-ghost !px-3 text-sm" onClick={onBack} aria-label="Back">
          <ArrowLeft size={16} weight="bold" aria-hidden />
        </button>
        <h1 className="text-lg font-extrabold">Gallery · #{day.n}</h1>
        <button className="btn btn-ghost !px-3 text-sm" onClick={() => (me ? onMakeOwn() : showLoginPrompt())}>
          <span className="inline-flex items-center gap-1"><Plus size={16} weight="bold" aria-hidden /> Make</span>
        </button>
      </header>
      {!day.open && <p className="mt-2 rounded-xl bg-[var(--bg-2)] px-3 py-2 text-center text-xs">This gallery has closed.</p>}

      <div className="mt-3 flex justify-center gap-2" role="tablist">
        {tabs.map((t) => (
          <button key={t} role="tab" aria-selected={sort === t} className={`btn !min-h-9 !px-4 text-xs ${sort === t ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setSort(t)}>
            {t === 'top' ? 'Top' : t === 'new' ? 'New' : 'Pending'}
          </button>
        ))}
      </div>

      <main className="mt-3 min-h-0 flex-1 overflow-y-auto">
        {entries === null ? (
          <p className="mt-10 text-center text-sm text-[var(--ink-dim)]">Loading…</p>
        ) : entries.length === 0 ? (
          <p className="mt-10 text-center text-sm text-[var(--ink-dim)]">No cut-outs yet. Be the first to make one!</p>
        ) : (
          <ul className="grid grid-cols-3 gap-3">
            {entries.map((e) => {
              const mine = e.userName === me?.username;
              return (
                <li key={e.id} className={`flex flex-col items-center rounded-2xl bg-[var(--bg-2)] p-2 ${e.status === 'removed' ? 'opacity-40' : ''}`}>
                  <FlakeView flake={e.flake} className="aspect-square w-full" label={`Cut-out by u/${e.userName}`} />
                  <p className="mt-1 w-full truncate text-center text-[11px] text-[var(--ink-dim)]">u/{e.userName}</p>
                  <button
                    className={`mt-1 min-h-9 w-full rounded-full text-xs font-bold ${e.votedByMe ? 'bg-[var(--accent)] text-[#0e1a2b]' : 'bg-[var(--bg)]'}`}
                    aria-pressed={e.votedByMe}
                    aria-label={`Upvote cut-out by u/${e.userName}, ${e.votes} votes`}
                    disabled={mine || e.votedByMe || !day.open || pending === e.id}
                    onClick={() => vote(e)}
                  >
                    <span className="inline-flex items-center justify-center gap-0.5">
                      <CaretUp size={14} weight="fill" aria-hidden /> {e.votes}
                    </span>
                  </button>
                  {me?.isMod && (
                    <div className="mt-1 flex w-full gap-1 text-[10px]">
                      <button className="min-h-8 flex-1 rounded-full bg-[var(--bg)]" disabled={e.status === 'approved'} onClick={() => moderate(e, 'approved')}>
                        {e.status === 'approved' ? (
                          <span className="inline-flex items-center justify-center gap-0.5">
                            <Check size={12} weight="bold" aria-hidden /> Approved
                          </span>
                        ) : (
                          'Approve'
                        )}
                      </button>
                      <button className="min-h-8 flex-1 rounded-full bg-[var(--bg)]" disabled={e.status === 'removed'} onClick={() => moderate(e, 'removed')}>
                        Remove
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </div>
  );
};
