import { Hono } from 'hono';
import type { AppEnv } from '../types';
import { githubReadRoutes } from './githubReadRoutes';

export const githubRoutes = new Hono<{ Bindings: AppEnv }>().route(
  '/',
  githubReadRoutes
);
