import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context } from '@devvit/web/server';
import { createDailyPost } from '../core/daily';

export const menu = new Hono();

menu.post('/post-now', async (c) => {
  try {
    const { postId } = await createDailyPost();
    return c.json<UiResponse>({ navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${postId}` }, 200);
  } catch (error) {
    console.error(`post-now failed: ${error}`);
    return c.json<UiResponse>({ showToast: 'Could not post today’s Snip' }, 400);
  }
});
