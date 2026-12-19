import { loadFeedEntries, renderAtom, renderJsonFeed, renderRss } from './feed';

const renderers = {
	atom: { render: renderAtom, type: 'application/atom+xml; charset=utf-8' },
	rss: { render: renderRss, type: 'application/rss+xml; charset=utf-8' },
	json: { render: renderJsonFeed, type: 'application/feed+json; charset=utf-8' },
};

/** Static endpoint handler serving the feed in the given format. */
export function feedResponse(format: keyof typeof renderers, site: URL | undefined): Response {
	if (!site) throw new Error('astro.config site is required to build feeds');
	const { render, type } = renderers[format];
	return new Response(render(loadFeedEntries(), site.href), { headers: { 'Content-Type': type } });
}
