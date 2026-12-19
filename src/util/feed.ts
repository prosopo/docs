import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

export const FEED_TITLE = 'Prosopo Docs: new and updated pages';
export const FEED_DESCRIPTION = 'New and updated pages in the Prosopo documentation.';
export const FEED_LIMIT = 50;
const CONTENT_ROOT = 'src/content/docs/';
const CONTENT_DIR = `${CONTENT_ROOT}en/`;

export interface FeedEntry {
	/** Page path under the site root, e.g. `/en/basics/`. */
	path: string;
	title: string;
	summary: string;
	/** `new` when the commit added the page, otherwise `updated`. */
	change: 'new' | 'updated';
	date: Date;
}

const RECORD = '\u001e';
const FIELD = '\u001f';

/** Format for `git log`; each commit starts with RECORD, then date and subject, then name-status lines. */
export const GIT_LOG_FORMAT = `${RECORD}%cI${FIELD}%s`;

/** Docs page path for a content file, or undefined for non-page files. */
export function pagePath(file: string): string | undefined {
	if (!file.startsWith(CONTENT_DIR)) return undefined;
	const match = /^(.*?)(?:\/index)?\.mdx?$/.exec(file.slice(CONTENT_ROOT.length));
	return match ? `/${match[1]}/` : undefined;
}

/** Title from the page frontmatter, falling back to the given value. */
export function frontmatterTitle(source: string, fallback: string): string {
	const block = /^---\r?\n([\s\S]*?)\r?\n---/.exec(source)?.[1] ?? '';
	const line = /^title:\s*(.+)$/m.exec(block)?.[1]?.trim();
	if (!line) return fallback;
	return line.replace(/^(['"])(.*)\1$/, '$2');
}

/**
 * Parses `git log --name-status` output (newest first) into one entry per page,
 * keeping the newest change of each page, capped at `limit`.
 */
export function parseGitLog(
	log: string,
	titleOf: (path: string, file: string) => string | undefined,
	limit = FEED_LIMIT,
): FeedEntry[] {
	const seen = new Set<string>();
	const entries: FeedEntry[] = [];
	for (const record of log.split(RECORD)) {
		const [head = '', ...rest] = record.split('\n');
		const [iso, subject = ''] = head.split(FIELD);
		const date = new Date(iso ?? '');
		if (Number.isNaN(date.getTime())) continue;
		for (const line of rest) {
			const [status = '', ...files] = line.split('\t');
			const file = files[files.length - 1];
			if (!file || status.startsWith('D')) continue;
			const path = pagePath(file);
			if (!path || seen.has(path)) continue;
			const title = titleOf(path, file);
			if (title === undefined) continue;
			seen.add(path);
			entries.push({
				path,
				title,
				summary: subject.replace(/\s*\(#\d+\)$/, ''),
				change: status.startsWith('A') ? 'new' : 'updated',
				date,
			});
			if (entries.length >= limit) return entries;
		}
	}
	return entries;
}

/** Reads recent English page changes from the git history of the working tree. */
export function loadFeedEntries(limit = FEED_LIMIT): FeedEntry[] {
	const log = execFileSync(
		'git',
		['log', `--format=${GIT_LOG_FORMAT}`, '--name-status', '--no-merges', '--', CONTENT_DIR],
		{ encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
	);
	return parseGitLog(
		log,
		(path, file) => {
			try {
				return frontmatterTitle(readFileSync(file, 'utf8'), path);
			} catch {
				return undefined;
			}
		},
		limit,
	);
}

export function escapeXml(text: string): string {
	return text
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&apos;');
}

const label = (entry: FeedEntry): string => `${entry.change === 'new' ? 'New' : 'Updated'}: ${entry.title}`;
const describe = (entry: FeedEntry): string => (entry.summary ? `${label(entry)}. ${entry.summary}` : label(entry));
const url = (site: string, entry: FeedEntry): string => new URL(entry.path, site).href;
const entryId = (site: string, entry: FeedEntry): string => `${url(site, entry)}#${entry.date.toISOString()}`;
const feedUpdated = (entries: FeedEntry[]): Date => entries[0]?.date ?? new Date(0);

export function renderAtom(entries: FeedEntry[], site: string): string {
	const self = new URL('/feed.xml', site).href;
	const items = entries
		.map(
			(e) => `  <entry>
    <id>${escapeXml(entryId(site, e))}</id>
    <title>${escapeXml(label(e))}</title>
    <link href="${escapeXml(url(site, e))}"/>
    <updated>${e.date.toISOString()}</updated>
    <summary>${escapeXml(describe(e))}</summary>
  </entry>`,
		)
		.join('\n');
	return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <id>${escapeXml(site)}</id>
  <title>${escapeXml(FEED_TITLE)}</title>
  <subtitle>${escapeXml(FEED_DESCRIPTION)}</subtitle>
  <link rel="self" type="application/atom+xml" href="${escapeXml(self)}"/>
  <link rel="alternate" type="text/html" href="${escapeXml(site)}"/>
  <updated>${feedUpdated(entries).toISOString()}</updated>
${items}
</feed>
`;
}

export function renderRss(entries: FeedEntry[], site: string): string {
	const self = new URL('/rss.xml', site).href;
	const items = entries
		.map(
			(e) => `    <item>
      <title>${escapeXml(label(e))}</title>
      <link>${escapeXml(url(site, e))}</link>
      <guid isPermaLink="false">${escapeXml(entryId(site, e))}</guid>
      <pubDate>${e.date.toUTCString()}</pubDate>
      <description>${escapeXml(describe(e))}</description>
    </item>`,
		)
		.join('\n');
	return `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(FEED_TITLE)}</title>
    <link>${escapeXml(site)}</link>
    <description>${escapeXml(FEED_DESCRIPTION)}</description>
    <atom:link rel="self" type="application/rss+xml" href="${escapeXml(self)}"/>
    <lastBuildDate>${feedUpdated(entries).toUTCString()}</lastBuildDate>
${items}
  </channel>
</rss>
`;
}

export function renderJsonFeed(entries: FeedEntry[], site: string): string {
	return JSON.stringify(
		{
			version: 'https://jsonfeed.org/version/1.1',
			title: FEED_TITLE,
			description: FEED_DESCRIPTION,
			home_page_url: site,
			feed_url: new URL('/feed.json', site).href,
			items: entries.map((e) => ({
				id: entryId(site, e),
				url: url(site, e),
				title: label(e),
				content_text: describe(e),
				date_modified: e.date.toISOString(),
			})),
		},
		null,
		2,
	);
}
