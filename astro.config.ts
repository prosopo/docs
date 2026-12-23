import { unified } from '@astrojs/markdown-remark';
import { defineConfig, sharpImageService } from 'astro/config';
import { makeLocalesConfig } from './config/locales';
import { makeSidebar } from './config/sidebar';
import { rehypeAccessibleTables } from './plugins/rehype-accessible-tables';
import { rehypeIntentLinks } from './plugins/rehype-intent-links';
import { rehypeTasklistEnhancer } from './plugins/rehype-tasklist-enhancer';
import { remarkFallbackLang } from './plugins/remark-fallback-lang';
import { elementIds } from './integrations/elementIds';
import { sitemap } from './integrations/sitemap';
import rehypeSlug from 'rehype-slug';
import remarkSmartypants from 'remark-smartypants';
import starlight from '@astrojs/starlight';
import { builtinModules } from 'module';

const site = 'https://docs.prosopo.io/';

const allExternal = [
	...builtinModules,
	...builtinModules.map((m) => `node:${m}`)
]

export default defineConfig({
	site,

	integrations: [
		starlight({
			title: 'Prosopo Docs',
			lastUpdated: true,

			customCss: ['./src/styles/custom.css', './src/styles/brand.css'],
			components: {
				EditLink: './src/components/starlight/EditLink.astro',
				Footer: './src/components/starlight/Footer.astro',
				Head: './src/components/starlight/Head.astro',
				PageTitle: './src/components/starlight/PageTitle.astro',
				TableOfContents: './src/components/starlight/TableOfContents.astro',
				PageSidebar: './src/components/starlight/PageSidebar.astro',
				SiteTitle: './src/components/starlight/SiteTitle.astro',
				Search: './src/components/starlight/Search.astro',
				Sidebar: './src/components/starlight/Sidebar.astro',
				SocialIcons: './src/components/starlight/SocialIcons.astro',
				ThemeProvider: './src/components/starlight/ThemeProvider.astro',
				ThemeSelect: './src/components/starlight/ThemeSelect.astro',
			},
			editLink: {
				baseUrl: 'https://github.com/prosopo/docs/edit/main',
			},
			defaultLocale: 'en',
			locales: makeLocalesConfig(),
			sidebar: makeSidebar(),
			social: [
				{ icon: 'github', label: 'GitHub', href: 'https://github.com/prosopo/captcha' },
				{ icon: 'discord', label: 'Discord', href: 'https://discord.gg/dwQx2w9Tgm' },
			],
			pagefind: false,
			head: [
				// Add ICO favicon fallback for Safari.
				{
					tag: 'link',
					attrs: {
						rel: 'icon',
						href: '/favicon.ico',
						sizes: '32x32',
					},
				},
			],
		}),
		sitemap(),
		elementIds(),
	],
	trailingSlash: 'always',
	build: { assets: '_assets' },
	scopedStyleStrategy: 'where',
	compressHTML: false,
	markdown: {
		processor: unified({
		// Override with our own config
		smartypants: false,
		remarkPlugins: [
			[remarkSmartypants, { dashes: false }],
			// Add our custom plugin that marks links to fallback language pages
			remarkFallbackLang(),
		],
		rehypePlugins: [
			rehypeSlug,
			// Tweak GFM task list syntax
			rehypeTasklistEnhancer(),
			rehypeIntentLinks(),
			rehypeAccessibleTables(),
		],
		}),
	},
	image: {
		service: sharpImageService(),
	},
	vite: {
		plugins: [
			{
				name: 'raw-jsonc-loader',
				transform(code, id) {
					// Handle .jsonc files (with or without ?raw suffix)
					if (id.includes('.jsonc')) {
						const json = JSON.stringify(code)
							.replace(/\u2028/g, '\\u2028')
							.replace(/\u2029/g, '\\u2029');
						return {
							code: `export default ${json}`,
							map: null
						};
					}
					return null;
				}
			}
		],
		optimizeDeps: {
			rolldownOptions: {
				moduleTypes: {
					'.jsonc': 'text',
				},
			},
		},
		ssr: {
			noExternal: ['@astrojs/starlight'],
			esbuild: {
				options: {
					loader: {
						'.jsonc': 'text',
					},
				},
			},
		},
		build: {
			modulePreload: { polyfill: true },
			rollupOptions: {
				external: [
					'fsevents',
					...allExternal
				],
			}
		}
	}
});
