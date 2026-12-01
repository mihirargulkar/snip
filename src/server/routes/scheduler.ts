import { Hono } from 'hono';
import { createDailyPost } from '../core/daily';

export const scheduler = new Hono();

scheduler.post('/daily', async (c) => {
  try {
    const { n } = await createDailyPost();
    return c.json({ status: 'ok', n }, 200);
  } catch (error) {
    console.error(`daily post failed: ${error}`);
    return c.json({ status: 'error' }, 500);
  }
});
