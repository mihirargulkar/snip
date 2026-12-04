import { Hono } from 'hono';
import { redis } from '@devvit/web/server';
import { createDailyPost } from '../core/daily';

export const scheduler = new Hono();

scheduler.post('/daily', async (c) => {
  // a retried or doubled cron run posts once per Pacific date
  const date = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });
  if ((await redis.hSetNX('posted', date, '1')) !== 1)
    return c.json({ status: 'skipped', date }, 200);
  try {
    const { n } = await createDailyPost();
    return c.json({ status: 'ok', n }, 200);
  } catch (error) {
    await redis.hDel('posted', [date]); // let a retry post it
    console.error(`daily post failed: ${error}`);
    return c.json({ status: 'error' }, 500);
  }
});
