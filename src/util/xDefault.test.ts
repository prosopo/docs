import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { xDefaultUrl } from './xDefault';

describe('xDefaultUrl', () => {
	it('points every language at the English page', () => {
		for (const lang of ['en', 'es', 'pt-br', 'it', 'fr', 'de']) {
			assert.equal(
				xDefaultUrl(`https://docs.prosopo.io/${lang}/basics/faq/`),
				'https://docs.prosopo.io/en/basics/faq/'
			);
		}
	});

	it('only rewrites the leading language segment', () => {
		assert.equal(
			xDefaultUrl(new URL('https://docs.prosopo.io/de/advanced/de/')),
			'https://docs.prosopo.io/en/advanced/de/'
		);
	});

	it('leaves paths without a known language alone', () => {
		assert.equal(
			xDefaultUrl('https://docs.prosopo.io/zz/basics/'),
			'https://docs.prosopo.io/zz/basics/'
		);
	});
});
