// Copies the Project 307 member logins (hashed codes + signing key) to this Netlify site as env vars,
// so the sales-check page uses the same names, codes and levels. Never prints the values.
// Run from sites/sofamoney-app after `netlify link`:   node tools/team-env.mjs
import { execFileSync } from 'node:child_process';
const { USERS, SECRET } = await import('../../../project307/netlify/secrets.mjs');
const set = (k, v) => execFileSync('netlify', ['env:set', k, v, '--scope', 'functions'], { stdio: ['ignore', 'ignore', 'inherit'] });
set('BACKEND_USERS', JSON.stringify(USERS));
set('BACKEND_SECRET', SECRET);
console.log(`Done: ${USERS.length} team members copied (values not shown). Redeploy for it to take effect.`);
