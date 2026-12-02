import { matchesPrefix, stripLocale } from './intent';

export const SIGNUP_URL = 'https://prosopo.io/register/';
export const ASSESSMENT_URL = 'https://prosopo.io/tools/bot-vulnerability-test/';

export type SignupPlacement = 'inline' | 'sidebar' | 'production';

export type AssessmentPlacement = Exclude<SignupPlacement, 'production'>;

const SITE_KEY_PAGES: ReadonlyArray<string> = [
	'/basics/index',
	'/basics/client-side-rendering',
	'/basics/server-side-verification',
	'/basics/invisible-captcha',
	'/basics/demo-keys',
	'/basics/test-keys',
	'/framework-integrations',
	'/wordpress-plugin',
	'/integrations',
	'/demos',
];

const docsPath = (pathname: string): string => {
	const path = stripLocale(pathname).replace(/\/+$/, '');
	return path === '/basics' ? '/basics/index' : path;
};

export const showsSiteKeyCta = (pathname: string): boolean => {
	const path = docsPath(pathname);
	return SITE_KEY_PAGES.some((prefix: string): boolean => matchesPrefix(path, prefix));
};

const PROTECT_PAGES: ReadonlyArray<string> = [
	'/protect-edge',
	'/protect-mobile',
	'/portal/protect',
	'/portal/protect-traffic',
	'/portal/verdicts',
	'/portal/agents',
];

export const showsAssessmentCta = (pathname: string): boolean => {
	const path = docsPath(pathname);
	return PROTECT_PAGES.some((prefix: string): boolean => matchesPrefix(path, prefix));
};

export const signupSource = (pathname: string): string =>
	matchesPrefix(docsPath(pathname), '/wordpress-plugin') ? 'docs-wordpress' : 'docs';

/**
 * Names the docs page and placement, for the `cta` parameter of links to
 * prosopo.io. No UTM tags: docs shares the prosopo.io analytics, where a
 * tagged link replaces the visit's real source.
 */
const ctaName = (pathname: string, placement: SignupPlacement): string => {
	const page = docsPath(pathname)
		.replace(/[^a-z0-9]+/gi, '-')
		.replace(/^-+|-+$/g, '')
		.toLowerCase();
	return `docs-${placement}-${page}`;
};

export const signupHref = (pathname: string, placement: SignupPlacement): string => {
	const url = new URL(SIGNUP_URL);
	url.searchParams.set('source', signupSource(pathname));
	url.searchParams.set('cta', ctaName(pathname, placement));
	return url.toString();
};

export const assessmentHref = (pathname: string, placement: AssessmentPlacement): string => {
	const url = new URL(ASSESSMENT_URL);
	url.searchParams.set('cta', ctaName(pathname, placement));
	return url.toString();
};

export const SIGNUP_EVENT_CLASS = 'plausible-event-name=Docs+Get+Site+Key';

export const signupEventClasses = (placement: SignupPlacement): string =>
	`${SIGNUP_EVENT_CLASS} plausible-event-placement=${placement}`;

export const ASSESSMENT_EVENT_CLASS = 'plausible-event-name=Docs+Bot+Vulnerability+Test';

export const assessmentEventClasses = (placement: AssessmentPlacement): string =>
	`${ASSESSMENT_EVENT_CLASS} plausible-event-placement=${placement}`;
