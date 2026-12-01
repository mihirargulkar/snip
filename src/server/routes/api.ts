import { Hono } from 'hono';

export const api = new Hono();

api.get('/ping', (c) => c.json({ ok: true }));
