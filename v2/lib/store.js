// Where saved stories live: a private Vercel Blob store, or a folder on this computer when WB_STORE_DIR is set (for trying things out).
// Uploads and listings are the scarce part of the free plan (2,000 a month), so a story is only two or three files and the shelf is one file.
import { put, get, del, list } from '@vercel/blob';
import { mkdir, readFile, writeFile, rm, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname } from 'node:path';

const cloud = {
  // Resolves to { body, tag }, or null when there is no such file.
  async read(path) { const r = await get(path, { access: 'private', useCache: false }); return r && r.stream ? { body: r.stream, tag: r.blob.etag.replace(/^W\//, '') } : null; },
  // tag: only write if the file is still the one that was read. null: only write if there is no such file yet. undefined: always write.
  write: (path, body, type, tag) => put(path, body, { access: 'private', contentType: type, allowOverwrite: tag !== null, ...(tag ? { ifMatch: tag } : {}) }),
  remove: paths => (paths.length ? del(paths) : null),
  async paths(prefix) { const all = []; let cursor; do { const r = await list({ prefix, cursor, limit: 1000 }); all.push(...r.blobs.map(b => b.pathname)); cursor = r.hasMore ? r.cursor : null; } while (cursor); return all; },
};

const folder = root => {
  const at = p => `${root}/${p}`, tagOf = b => createHash('sha1').update(b).digest('hex'), load = p => readFile(at(p)).catch(() => null);
  return {
    async read(p) { const b = await load(p); return b && { body: b, tag: tagOf(b) }; },
    async write(p, body, type, tag) { const old = await load(p); if (tag === null ? old : tag && (!old || tagOf(old) !== tag)) throw new Error('changed'); await mkdir(dirname(at(p)), { recursive: true }); await writeFile(at(p), Buffer.from(body)); },
    remove: ps => Promise.all(ps.map(p => rm(at(p), { force: true }))),
    async paths(prefix) { const all = await readdir(root, { recursive: true, withFileTypes: true }).catch(() => []); return all.filter(f => f.isFile()).map(f => `${f.parentPath}/${f.name}`.slice(root.length + 1)).filter(p => p.startsWith(prefix)); },
  };
};

export const ready = () => !!(process.env.WB_STORE_DIR || process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
export const files = process.env.WB_STORE_DIR ? folder(process.env.WB_STORE_DIR) : cloud;

const INDEX = 'shelf.json', textOf = f => new Response(f.body).text();
export const cardOf = (id, s) => ({ id, q: s.q, title: s.title, icon: s.icon, at: s.at, topic: s.topic, cover: s.cover, clips: s.clips, packs: s.packs, rev: s.rev });

// The shelf: a card for every story, and the ids of removed ones so that no device brings them back.
export async function shelf() {
  const f = await files.read(INDEX);
  if (f) return { ...JSON.parse(await textOf(f)), tag: f.tag };
  const stories = []; // no shelf yet, or it was lost: build it from the stories themselves
  for (const p of (await files.paths('stories/')).filter(p => p.endsWith('/story.json'))) { const s = await files.read(p); if (s) stories.push(cardOf(p.split('/')[1], JSON.parse(await textOf(s)))); }
  return { stories, gone: [], tag: null };
}
export async function changeShelf(change) {
  for (let go = 0; ; go++) {
    const { tag, ...s } = await shelf(), next = change(s);
    try { await files.write(INDEX, JSON.stringify(next), 'application/json', tag); return next; }
    catch (e) { if (go >= 4) throw e; await new Promise(r => setTimeout(r, 80 + Math.random() * 300)); } // another device saved at the same moment
  }
}
