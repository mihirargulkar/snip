import { Hono } from 'hono';
import type { TriggerResponse } from '@devvit/web/shared';
import { createDailyPost } from '../core/daily';
import { getCurrentDay } from '../core/store';

export const triggers = new Hono();

triggers.post('/on-app-install', async (c) => {
  try {
    if ((await getCurrentDay()) === 0) await createDailyPost();
    return c.json<TriggerResponse>({ status: 'success', message: 'Snip installed' }, 200);
  } catch (error) {
    console.error(`install post failed: ${error}`);
    return c.json<TriggerResponse>({ status: 'error', message: 'Failed to create the first Snip' }, 400);
  }
});
