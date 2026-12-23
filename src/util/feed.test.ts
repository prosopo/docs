import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { escapeXml, frontmatterTitle, pagePath, parseGitLog, renderAtom, renderJsonFeed, renderRss } from './feed';
import type { FeedEntry } from './feed';

const R = '\u001e';
const F = '\u001f';
const site = 'https://docs.prosopo.io/';
const titleOf = (path: string): string => `T ${path}`;

describe('pagePath', () => {
	it('maps content files to page paths', () => {
		assert.equal(pagePath('src/content/docs/en/basics/index.mdx'), '/en/basics/');
		assert.equal(pagePath('src/content/docs/en/contribute.mdx'), '/en/contribute/');
		assert.equal(pagePath('src/content/docs/en/basics/image.png'), undefined);
		assert.equal(pagePath('src/content/docs/de/basics/index.mdx'), undefined);
	});
});

describe('frontmatterTitle', () => {
	it('reads plain and quoted titles', () => {
		assert.equal(frontmatterTitle('---\ntitle: Hello\n---\nbody', 'x'), 'Hello');
		assert.equal(frontmatterTitle('---\ntitle: "A: B"\n---\n', 'x'), 'A: B');
		assert.equal(frontmatterTitle('no frontmatter', 'x'), 'x');
	});
});

describe('parseGitLog', () => {
	const log = [
		`${R}2026-03-02T10:00:00+00:00${F}Rewrite basics (#12)`,
		'',
		'M\tsrc/content/docs/en/basics/index.mdx',
		'D\tsrc/content/docs/en/gone.mdx',
		`${R}2026-03-01T10:00:00+00:00${F}Add contribute`,
		'',
		'A\tsrc/content/docs/en/contribute.mdx',
		'M\tsrc/content/docs/en/basics/index.mdx',
		'R100\tsrc/content/docs/en/old.mdx\tsrc/content/docs/en/renamed.mdx',
	].join('\n');

	it('keeps the newest change per page and skips deletions', () => {
		const entries = parseGitLog(log, titleOf);
		assert.deepEqual(
			entries.map((e) => [e.path, e.change, e.summary]),
			[
				['/en/basics/', 'updated', 'Rewrite basics'],
				['/en/contribute/', 'new', 'Add contribute'],
				['/en/renamed/', 'updated', 'Add contribute'],
			],
		);
	});

	it('honours the limit and skips pages without a title', () => {
		assert.equal(parseGitLog(log, titleOf, 1).length, 1);
		assert.equal(parseGitLog(log, () => undefined).length, 0);
	});
});

describe('renderers', () => {
	const entries: FeedEntry[] = [
		{ path: '/en/a/', title: 'A & B', summary: 'Did <it>', change: 'new', date: new Date('2026-03-01T00:00:00Z') },
	];

	it('escapes xml', () => {
		assert.equal(escapeXml(`<&>"'`), '&lt;&amp;&gt;&quot;&apos;');
	});

	it('renders atom', () => {
		const out = renderAtom(entries, site);
		assert.match(out, /<feed xmlns="http:\/\/www.w3.org\/2005\/Atom">/);
		assert.match(out, /<link href="https:\/\/docs.prosopo.io\/en\/a\/"\/>/);
		assert.match(out, /New: A &amp; B/);
		assert.match(out, /<updated>2026-03-01T00:00:00.000Z<\/updated>/);
	});

	it('renders rss', () => {
		const out = renderRss(entries, site);
		assert.match(out, /<rss version="2.0"/);
		assert.match(out, /<pubDate>Sun, 01 Mar 2026 00:00:00 GMT<\/pubDate>/);
		assert.match(out, /Did &lt;it&gt;/);
	});

	it('renders json feed', () => {
		const out = JSON.parse(renderJsonFeed(entries, site));
		assert.equal(out.feed_url, 'https://docs.prosopo.io/feed.json');
		assert.equal(out.items[0].url, 'https://docs.prosopo.io/en/a/');
	});

	it('renders empty feeds', () => {
		assert.match(renderAtom([], site), /<updated>1970-01-01/);
	});
});
