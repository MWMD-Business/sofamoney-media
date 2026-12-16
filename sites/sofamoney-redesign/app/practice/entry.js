// Practice copy: the real Sofa Money server code runs inside the page, with a pretend AI and storage on this phone only.
import { useMemory, memEntries } from '../lib/store.mjs';
import { setClaude } from '../lib/scan.mjs';
import { LIMITS } from '../lib/game.mjs';
import { fakeReply } from '../test/mock.mjs';
import api from '../netlify/functions/api.mjs';
const KEY = 'sm_practice_db';
let saved = []; try { saved = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch {}
useMemory(saved); globalThis.__sofaTest = true;   // turns the pretend AI on
LIMITS.freePerIp = 999;
setClaude(async p => { await new Promise(r => setTimeout(r, 1600)); return fakeReply('demo', p); });
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(memEntries())); } catch {} };
const realFetch = window.fetch.bind(window);
window.fetch = async (u, o) => {
  if (!String(u).includes('/api/app')) return realFetch(u, o);
  const r = await api(new Request(new URL('/api/app', location.href), o), { ip: 'practice' });
  save(); return r;
};
window.resetPractice = () => { Object.keys(localStorage).filter(k => k.startsWith('sm_')).forEach(k => localStorage.removeItem(k)); location.reload(); };
