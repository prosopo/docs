import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createStorageClient, listLocalFiles, planSync, purgePullZone, syncDirectory } from './sync.mjs';

const response = (status, body) =>
	new Response(body === undefined ? null : JSON.stringify(body), { status });

test('planSync uploads every local file and removes only remote leftovers', () => {
	assert.deepEqual(planSync(['a.html', 'b/c.js'], ['a.html', 'old.html']), {
		upload: ['a.html', 'b/c.js'],
		remove: ['old.html'],
	});
});

test('listLocalFiles returns sorted slash-separated paths', async () => {
	const root = await mkdtemp(join(tmpdir(), 'bunny-'));
	try {
		await mkdir(join(root, 'en', 'basics'), { recursive: true });
		await writeFile(join(root, 'index.html'), 'x');
		await writeFile(join(root, 'en', 'basics', 'index.html'), 'y');
		assert.deepEqual(await listLocalFiles(root), ['en/basics/index.html', 'index.html']);
	} finally {
		await rm(root, { recursive: true });
	}
});

test('list walks directories recursively', async () => {
	const tree = {
		'': [
			{ ObjectName: 'en', IsDirectory: true },
			{ ObjectName: 'index.html', IsDirectory: false },
		],
		'en/': [{ ObjectName: 'a.html', IsDirectory: false }],
	};
	const client = createStorageClient({
		zone: 'z',
		password: 'p',
		fetchFn: async (url) => response(200, tree[url.replace('https://storage.bunnycdn.com/z/', '')]),
	});
	assert.deepEqual(await client.list(), ['en/a.html', 'index.html']);
});

test('requests retry on 429, 5xx and network errors, then give up', async () => {
	const outcomes = [503, 429, 'throw', 201];
	const fetchFn = async () => {
		const next = outcomes.shift();
		if (next === 'throw') throw new Error('timed out');
		return response(next);
	};
	const client = createStorageClient({ zone: 'z', password: 'p', fetchFn, backoffMs: 1 });
	await client.put('a', 'x');
	assert.equal(outcomes.length, 0);
	const failing = createStorageClient({
		zone: 'z',
		password: 'p',
		fetchFn: async () => response(401),
	});
	await assert.rejects(failing.put('a', 'x'), /HTTP 401/);
	const unreachable = createStorageClient({
		zone: 'z',
		password: 'p',
		backoffMs: 1,
		fetchFn: async () => {
			throw new Error('timed out');
		},
	});
	await assert.rejects(unreachable.put('a', 'x'), /PUT https:\/\/storage.bunnycdn.com\/z\/a: timed out/);
});

test('syncDirectory purges after uploading and again after deleting stale files, sending the access key', async () => {
	const root = await mkdtemp(join(tmpdir(), 'bunny-'));
	const calls = [];
	try {
		await writeFile(join(root, 'index.html'), 'x');
		const fetchFn = async (url, init) => {
			calls.push(`${init.method} ${url.split('/z/')[1]}`);
			assert.equal(init.headers.AccessKey, 'secret');
			return init.method === 'GET'
				? response(200, [{ ObjectName: 'gone.html', IsDirectory: false }])
				: response(201);
		};
		const plan = await syncDirectory({
			root,
			client: createStorageClient({ zone: 'z', password: 'secret', fetchFn }),
			purge: async () => calls.push('PURGE'),
			log: () => {},
		});
		assert.deepEqual(plan, { upload: ['index.html'], remove: ['gone.html'] });
		assert.deepEqual(calls, ['GET ', 'PUT index.html', 'PURGE', 'DELETE gone.html', 'PURGE']);
	} finally {
		await rm(root, { recursive: true });
	}
});

test('syncDirectory logs a delete that keeps failing instead of aborting the deploy', async () => {
	const root = await mkdtemp(join(tmpdir(), 'bunny-'));
	const logs = [];
	try {
		await writeFile(join(root, 'index.html'), 'x');
		const fetchFn = async (url, init) => {
			if (init.method === 'GET')
				return response(200, [
					{ ObjectName: 'stuck.webp', IsDirectory: false },
					{ ObjectName: 'gone.html', IsDirectory: false },
				]);
			if (init.method === 'DELETE' && url.endsWith('stuck.webp')) throw new Error('timed out');
			return response(201);
		};
		await syncDirectory({
			root,
			client: createStorageClient({ zone: 'z', password: 'p', fetchFn, backoffMs: 1 }),
			purge: async () => {},
			log: (line) => logs.push(JSON.parse(line)),
		});
		assert.deepEqual(logs, [
			{
				event: 'bunny_sync',
				uploaded: 1,
				deleted: 1,
				undeleted: [
					{ file: 'stuck.webp', error: 'DELETE https://storage.bunnycdn.com/z/stuck.webp: timed out' },
				],
			},
		]);
	} finally {
		await rm(root, { recursive: true });
	}
});

test('purgePullZone posts to the pull zone with the account key and surfaces failures', async () => {
	const calls = [];
	await purgePullZone({
		pullZoneId: 42,
		apiKey: 'acct',
		fetchFn: async (url, init) => {
			calls.push([init.method, url, init.headers.AccessKey]);
			return response(204);
		},
	});
	assert.deepEqual(calls, [['POST', 'https://api.bunny.net/pullzone/42/purgeCache', 'acct']]);
	await assert.rejects(
		purgePullZone({ pullZoneId: 42, apiKey: 'bad', fetchFn: async () => response(401) }),
		/purge pull zone 42: HTTP 401/
	);
});

test('syncDirectory purges once when nothing is stale', async () => {
	const root = await mkdtemp(join(tmpdir(), 'bunny-'));
	let purges = 0;
	try {
		await writeFile(join(root, 'index.html'), 'x');
		await syncDirectory({
			root,
			client: createStorageClient({
				zone: 'z',
				password: 'p',
				fetchFn: async (_url, init) => (init.method === 'GET' ? response(200, []) : response(201)),
			}),
			purge: async () => {
				purges++;
			},
			log: () => {},
		});
		assert.equal(purges, 1);
	} finally {
		await rm(root, { recursive: true });
	}
});
