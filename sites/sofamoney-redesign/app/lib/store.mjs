// Tiny storage wrapper: Netlify Blobs in production, an in-memory map in tests / local runs.
let mem = null;
export const useMemory = (init = []) => { mem = new Map(init); };
export const memEntries = () => [...(mem || [])];   // for the in-browser practice copy, which saves this to the phone

function memStore(name) {
  const k = key => name + '/' + key;
  return {
    async get(key, opt = {}) {
      const v = mem.get(k(key));
      if (v === undefined) return null;
      return opt.type === 'json' ? JSON.parse(v.data) : v.data;
    },
    async getWithMetadata(key) { const v = mem.get(k(key)); return v ? { data: v.data, metadata: v.metadata || {} } : null; },
    async setJSON(key, val) { mem.set(k(key), { data: JSON.stringify(val) }); },
    async set(key, data, opt = {}) { mem.set(k(key), { data, metadata: opt.metadata }); },
    async delete(key) { mem.delete(k(key)); },
    async list({ prefix = '' } = {}) {
      const p = name + '/' + prefix;
      return { blobs: [...mem.keys()].filter(x => x.startsWith(p)).map(x => ({ key: x.slice(name.length + 1) })) };
    },
  };
}

const cache = {};
export async function store(name) {
  if (mem) return memStore(name);
  if (!cache[name]) {
    const { getStore } = await import('@netlify/blobs');
    cache[name] = getStore({ name, consistency: 'strong' });
  }
  return cache[name];
}
