import { parseArgs } from 'node:util';
import { createStorageClient, purgePullZone, syncDirectory } from './sync.mjs';

const { values } = parseArgs({ options: { dir: { type: 'string', default: 'dist' } } });
const env = Object.fromEntries(
	['BUNNY_STORAGE_ZONE', 'BUNNY_STORAGE_PASSWORD', 'BUNNY_PULL_ZONE_ID', 'BUNNY_API_KEY'].map((name) => [
		name,
		process.env[name],
	])
);
const missing = Object.keys(env).filter((name) => !env[name]);
if (missing.length) {
	console.error(`must be set: ${missing.join(', ')}`);
	process.exit(1);
}
await syncDirectory({
	root: values.dir,
	client: createStorageClient({ zone: env.BUNNY_STORAGE_ZONE, password: env.BUNNY_STORAGE_PASSWORD }),
	purge: async () => {
		await purgePullZone({ pullZoneId: env.BUNNY_PULL_ZONE_ID, apiKey: env.BUNNY_API_KEY });
		console.log(JSON.stringify({ event: 'bunny_purge', pullZoneId: env.BUNNY_PULL_ZONE_ID }));
	},
});
