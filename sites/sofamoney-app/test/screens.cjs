// Phone screenshots of the main screens, using the local server (fake AI, in-memory data).
// node test/screens.cjs  -> screens/*.png and a contact sheet at screens/sheet.jpg
const { chromium } = require('playwright');
const path = require('path');
const OUT = path.join(__dirname, '..', 'screens');
(async () => {
  const { start } = await import('./server.mjs');
  const { seed } = await import('./seed.mjs');
  const api = await import('../netlify/functions/api.mjs');
  const srv = await start(0); await seed();
  const base = 'http://localhost:' + srv.address().port;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'dark' });
  const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  const shot = async (name, full) => { await page.waitForTimeout(500); await page.screenshot({ path: path.join(OUT, name + '.png'), fullPage: !!full }); console.log('shot', name); };
  const files = [];
  const snap = async (name, full) => { await shot(name, full); files.push(name); };

  await page.goto(base + '/'); await page.waitForSelector('.hero');
  await snap('01-welcome');
  await page.check('#adult'); await page.fill('#nick', 'Captain Cushion'); await page.fill('#pass', 'correct horse 1');
  await page.click('#pwgo'); await page.waitForSelector('.scanbtn');
  // make the new account look a few days old with a 3-day check-in run, so the track shows
  const { readSession } = await import('../lib/auth.mjs');
  const uid = await readSession(await page.evaluate(() => localStorage.getItem('sm_token')));
  const u = await api.getUser(uid); const G = await import('../lib/game.mjs');
  u.created = new Date(Date.now() - 5 * 864e5).toISOString();
  u.checkin = { last: G.today(new Date(Date.now() - 864e5)), day: 2, weeks: 0 }; u.streak = { last: G.today(new Date(Date.now() - 864e5)), count: 2, best: 2 };
  await api.saveUser(u);
  await page.evaluate(() => { location.hash = '#missions'; }); await page.evaluate(() => { location.hash = '#home'; });
  await page.reload(); await page.waitForSelector('#ci');
  await snap('02-home');
  await page.click('#ci'); await page.waitForTimeout(400);
  await snap('03-home-checked-in');
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('#scan')]);
  await fc.setFiles(path.join(__dirname, 'sample-item.jpg'));
  await page.waitForSelector('.price'); await snap('04-scan-result', true);
  await page.click('#lst'); await page.waitForSelector('.copybox'); await snap('05-listing', true);
  await page.click('#sold'); await page.waitForSelector('.sheet');
  await page.setInputFiles('#ss', path.join(__dirname, 'sample-proof.png'));
  await page.fill('#sp', '135'); await page.fill('#sw', 'eBay');
  await snap('06-sale-form');
  await page.click('#sgo'); await page.waitForSelector('#sales .mission');
  await snap('07-me', true);
  await page.goto(base + '/#missions'); await page.waitForSelector('.ladder'); await snap('08-missions', true);
  await page.goto(base + '/#board'); await page.waitForSelector('.lb'); await snap('09-board-week');
  await page.click('[data-t=all]'); await snap('10-board-all');
  // unsure scan
  globalThis.__mockKind = 'unsure';
  await page.goto(base + '/#home'); await page.waitForSelector('.scanbtn');
  const u2 = await api.getUser(uid); u2.gold = { until: Date.now() + 864e5 }; u2.everGold = true; await api.saveUser(u2);   // Gold, so a 2nd scan is allowed
  await page.reload(); await page.waitForSelector('.scanbtn');
  const [fc2] = await Promise.all([page.waitForEvent('filechooser'), page.click('#scan')]);
  await fc2.setFiles(path.join(__dirname, 'sample-item.jpg'));
  await page.waitForSelector('#again'); await snap('11-scan-unsure');
  globalThis.__mockKind = 'ok';
  await page.goto(base + '/#settings'); await page.waitForSelector('.opts');
  await page.click('[data-k=color][data-v=goldfx]'); await page.waitForSelector('.opt.on[data-v=goldfx]');
  await page.click('[data-k=font][data-v=orbitron]'); await page.waitForSelector('.opt.on[data-v=orbitron]');
  await page.check('#fx'); await page.waitForTimeout(800);
  await snap('15-settings', true);
  await page.goto(base + '/#board'); await page.waitForSelector('.lb'); await page.click('[data-t=all]'); await page.waitForTimeout(1200); await snap('16-board-gold-styles');
  await page.goto(base + '/#settings'); await page.waitForSelector('.opts'); await page.click('[data-k=theme][data-v=light]'); await page.waitForTimeout(500);
  await page.goto(base + '/#home'); await page.waitForSelector('.scanbtn'); await snap('17-home-light');
  await page.goto(base + '/#board'); await page.waitForSelector('.lb'); await page.waitForTimeout(1000); await snap('18-board-light');
  await page.goto(base + '/#settings'); await page.waitForSelector('.opts'); await page.click('[data-k=theme][data-v=velvet]'); await page.waitForTimeout(500);
  await page.goto(base + '/#missions'); await page.waitForSelector('.ladder'); await snap('19-missions-velvet');
  await page.goto(base + '/#settings'); await page.waitForSelector('.opts'); await page.click('[data-k=theme][data-v=auto]');
  // team review
  await page.goto(base + '/team/'); await page.waitForSelector('#tname');
  await snap('12-team-login');
  await page.fill('#tname', 'Crewy'); await page.fill('#tcode', 'CREW1'); await page.click('#tgo');
  await page.waitForSelector('.sale'); await page.waitForTimeout(600); await snap('13-team-queue', true);
  await page.goto(base + '/privacy.html'); await snap('14-privacy');
  await browser.close(); srv.close();
  if (errors.length) { console.log('PAGE ERRORS:\n' + errors.join('\n')); process.exitCode = 1; }
  require('fs').writeFileSync(path.join(OUT, 'list.txt'), files.join('\n'));
})();
