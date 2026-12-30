import languages from '../i18n/languages';

const LangPrefixRE = new RegExp(`^/(${Object.keys(languages).join('|')})/`);

/** The English version of a docs page: the sitemap's x-default, matching the one Starlight puts in each page head. */
export function xDefaultUrl(url: string | URL): string {
	const target = new URL(url);
	target.pathname = target.pathname.replace(LangPrefixRE, '/en/');
	return target.href;
}
