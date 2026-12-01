import { useEffect, useState } from 'react';
import { Timer } from '@phosphor-icons/react';
import { formatTime } from '../../shared/rules';
import { Count } from './Count';

type Props = {
  /** Server ms when the solve started; `offset` = server clock − device clock. */
  startedAt: number | undefined;
  offset: number;
  /** Server ms when it finished; the clock freezes there. */
  finishedAt?: number | undefined;
};

/** The running solve clock: m:ss with only the changed digits rolling. */
export const SolveTimer = ({ startedAt, offset, finishedAt }: Props) => {
  const [now, setNow] = useState(() => Date.now() + offset);

  useEffect(() => {
    if (finishedAt !== undefined) return;
    const t = setInterval(() => setNow(Date.now() + offset), 250);
    return () => clearInterval(t);
  }, [offset, finishedAt]);

  if (startedAt === undefined) return null;
  const seconds = Math.max(0, Math.floor(((finishedAt ?? now) - startedAt) / 1000));
  return (
    <span className="inline-flex items-center gap-1 text-sm font-bold tabular-nums" aria-label={`Time ${formatTime(seconds)}`}>
      <Timer size={16} weight="fill" aria-hidden />
      <Count value={seconds} format={formatTime} duration={350} stagger={30} />
    </span>
  );
};
