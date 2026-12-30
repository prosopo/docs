import type { APIRoute } from 'astro';
import { feedResponse } from '~/util/feedResponse';

export const GET: APIRoute = ({ site }) => feedResponse('atom', site);
