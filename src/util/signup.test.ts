import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { linkIntent } from './intent';
import {
	assessmentEventClasses,
	assessmentHref,
	showsAssessmentCta,
	showsSiteKeyCta,
	signupEventClasses,
	signupHref,
	signupSource,
} from './signup';

describe('showsSiteKeyCta', () => {
	it('is shown on integration pages in every locale', () => {
		for (const path of [
			'/en/basics/',
			'/en/basics/client-side-rendering/',
			'/de/framework-integrations/react-integration/',
			'/en/wordpress-plugin/contact-form-7/',
			'/en/basics/demo-keys/',
			'/en/integrations/qualtrics/',
		]) {
			assert.equal(showsSiteKeyCta(path), true, path);
		}
	});

	it('is not shown on reference and portal pages', () => {
		for (const path of [
			'/en/basics/faq/',
			'/en/advanced/api/',
			'/en/portal/sites/',
			'/en/welcome/',
		]) {
			assert.equal(showsSiteKeyCta(path), false, path);
		}
	});
});

describe('signupSource', () => {
	it('attributes WordPress plugin pages separately', () => {
		assert.equal(signupSource('/en/wordpress-plugin/'), 'docs-wordpress');
		assert.equal(signupSource('/fr/wordpress-plugin/elementor-pro/'), 'docs-wordpress');
	});

	it('attributes every other page to docs', () => {
		assert.equal(signupSource('/en/basics/client-side-rendering/'), 'docs');
	});
});

describe('signupHref', () => {
	it('carries the source, page and placement', () => {
		const url = new URL(signupHref('/de/basics/client-side-rendering/', 'inline'));
		assert.equal(`${url.origin}${url.pathname}`, 'https://prosopo.io/register/');
		assert.equal(url.searchParams.get('source'), 'docs');
		assert.equal(url.searchParams.get('cta'), 'docs-inline-basics-client-side-rendering');
	});

	it('sends WordPress readers with source=docs-wordpress', () => {
		const url = new URL(signupHref('/en/wordpress-plugin/divi/', 'sidebar'));
		assert.equal(url.searchParams.get('source'), 'docs-wordpress');
		assert.equal(url.searchParams.get('cta'), 'docs-sidebar-wordpress-plugin-divi');
	});

	it('never carries UTM tags, which would replace the visit source', () => {
		const url = new URL(signupHref('/en/basics/demo-keys/', 'production'));
		assert.deepEqual(
			[...url.searchParams.keys()].filter((key: string): boolean => key.startsWith('utm_')),
			[]
		);
	});

	it('is tagged as a signup link', () => {
		assert.match(linkIntent(signupHref('/en/basics/', 'inline')), /^signup:1$/);
	});
});

describe('signupEventClasses', () => {
	it('names one Plausible event and records the placement as a property', () => {
		assert.equal(
			signupEventClasses('production'),
			'plausible-event-name=Docs+Get+Site+Key plausible-event-placement=production'
		);
	});
});

describe('showsAssessmentCta', () => {
	it('is shown on Protect pages in every locale', () => {
		for (const path of [
			'/en/protect-edge/',
			'/en/protect-edge/cloudflare-worker/',
			'/fr/protect-mobile/android/',
			'/en/portal/protect/',
			'/en/portal/protect-traffic/',
			'/en/portal/verdicts/',
			'/en/portal/agents/',
		]) {
			assert.equal(showsAssessmentCta(path), true, path);
		}
	});

	it('is not shown on CAPTCHA, portal or reference pages', () => {
		for (const path of [
			'/en/basics/',
			'/en/portal/sites/',
			'/en/advanced/api/',
			'/en/wordpress-plugin/divi/',
		]) {
			assert.equal(showsAssessmentCta(path), false, path);
		}
	});
});

describe('assessmentHref', () => {
	it('links to the assessment form naming the page and placement', () => {
		const url = new URL(assessmentHref('/de/protect-edge/lambda-edge/', 'sidebar'));
		assert.equal(`${url.origin}${url.pathname}`, 'https://prosopo.io/enterprise-form/');
		assert.equal(url.searchParams.get('cta'), 'docs-sidebar-protect-edge-lambda-edge');
		assert.deepEqual([...url.searchParams.keys()], ['cta']);
	});

	it('is tagged as an enterprise contact link', () => {
		assert.equal(
			linkIntent(assessmentHref('/en/protect-edge/', 'inline')),
			linkIntent('https://prosopo.io/enterprise-form/')
		);
		assert.notEqual(linkIntent(assessmentHref('/en/protect-edge/', 'inline')), '');
	});
});

describe('assessmentEventClasses', () => {
	it('names its own Plausible event and records the placement', () => {
		assert.equal(
			assessmentEventClasses('inline'),
			'plausible-event-name=Docs+Book+Assessment plausible-event-placement=inline'
		);
	});
});
