import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import type { Link, Root } from 'mdast';
import { unified } from 'unified';
import { VFile } from 'vfile';
import { FALLBACK_MARKER, remarkFallbackLang } from './remark-fallback-lang';

const link = (url: string): Link => ({ type: 'link', url, children: [{ type: 'text', value: 'Page' }] });

const run = (pagePath: string, links: Link[]): Link[] => {
	const tree: Root = { type: 'root', children: [{ type: 'paragraph', children: links }] };
	const transformer = remarkFallbackLang().call(unified());
	if (!transformer) throw new Error('plugin returned no transformer');
	transformer(tree, new VFile({ path: path.resolve(pagePath) }), () => undefined);
	return links;
};

const marked = (l: Link): boolean => l.children.some((c) => c.type === 'html' && c.value === FALLBACK_MARKER);

test('marks a link to an untranslated page with a visible EN and an English label', () => {
	const [missing] = run('src/content/docs/de/basics/faq.mdx', [link('/de/no-such-page/')]);
	assert.ok(missing && marked(missing));
	assert.match(FALLBACK_MARKER, /lang="en"/);
	assert.match(FALLBACK_MARKER, /aria-hidden="true">\(EN\)/);
	assert.match(FALLBACK_MARKER, /sr-only">\(English version\)/);
});

test('leaves translated, external and English-page links alone', () => {
	const [translated, external] = run('src/content/docs/de/basics/faq.mdx', [link('/de/basics/faq/'), link('https://example.com/de/x/')]);
	assert.ok(translated && !marked(translated));
	assert.ok(external && !marked(external));
	const [fromEnglish] = run('src/content/docs/en/basics/faq.mdx', [link('/en/no-such-page/')]);
	assert.ok(fromEnglish && !marked(fromEnglish));
});
