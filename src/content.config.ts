import { type CollectionEntry, defineCollection } from 'astro:content';
import { docsLoader } from '@astrojs/starlight/loaders';
import { docsSchema } from '@astrojs/starlight/schema';
import { z } from 'astro/zod';

export const isEnglishEntry = (entry: CollectionEntry<'docs'>): boolean =>
	entry.id.startsWith('en/');

export const collections = {
	docs: defineCollection({
		loader: docsLoader(),
		schema: docsSchema({
			extend: z.object({
				intent: z.record(z.string(), z.number().min(0).max(1)).optional(),
			}),
		}),
	}),
};
