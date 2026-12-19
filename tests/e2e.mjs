import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const BASE = (process.env.SITE_BASE_URL || 'https://zipponaguranje.github.io/field-ops-skopje/').replace(/\/$/, '') + '/';
const OUT = 'test-results';
const VERSION = process.env.SITE_BUILD_VERSION || 'local';
await mkdir(OUT, { recursive: true });

const failures = [];
const results = [];
const record = (name, detail = '') => {
  results.push({ name, status: 'PASS', detail });
  console.log('PASS', name, detail);
};
const check = (condition, message) => assert.ok(condition, message);
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

function attachDiagnostics(page, label) {
  page.on('pageerror', error => failures.push(`[${label}] pageerror: ${error.stack || error.message}`));
  page.on('console', msg => {
    if (msg.type() === 'error') failures.push(`[${label}] console: ${msg.text()}`);
  });
  page.on('requestfailed', req => failures.push(`[${label}] request failed: ${req.url()} — ${req.failure()?.errorText || 'unknown'}`));
  page.on('response', response => {
    if (response.status() >= 400) failures.push(`[${label}] HTTP ${response.status()}: ${response.url()}`);
  });
}

async function getSnapshot(frame) {
  return frame.evaluate(() => {
    if (!window.__FIELD_OPS_E2E__) throw new Error('E2E bridge is missing. Load the game with ?e2e=1.');
    return window.__FIELD_OPS_E2E__.snapshot();
  });
}

async function runDesktop(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  attachDiagnostics(page, 'desktop');

  const response = await page.goto(BASE + '?v=' + VERSION + '&run=desktop', { waitUntil: 'domcontentloaded' });
  check(response?.status() === 200, 'Desktop entry point must return HTTP 200');
  await page.locator('#startBtn').waitFor({ state: 'visible', timeout: 30000 });
  await page.screenshot({ path: `${OUT}/desktop-menu.png`, fullPage: true });
  const desktopBridgeDiagnostic = await page.evaluate(() => ({
    bridge: typeof window.__FIELD_OPS_E2E__,
    marker: document.documentElement.dataset.fieldOpsE2e || null,
    title: document.title,
    scriptCount: document.scripts.length,
    sourceContainsBridge: document.documentElement.outerHTML.includes('FIELD OPS E2E TEST BRIDGE'),
    readyState: document.readyState
  }));
  check(desktopBridgeDiagnostic.bridge === 'object', 'Desktop E2E bridge failed to initialize: ' + JSON.stringify(desktopBridgeDiagnostic));
  record('Desktop E2E bridge initialized');
  check(await page.title().then(t => t.includes('Field Ops')), 'Desktop game document title should be set');
  check(await page.locator('#game').isVisible(), 'Desktop battlefield canvas should be visible');
  check(await page.locator('#mini').isVisible(), 'Desktop tactical mini-map should be visible');
  await page.screenshot({ path: `${OUT}/desktop-menu.png`, fullPage: true });
  record('Desktop launch, menu and canvas');

  await page.locator('#startBtn').click();
  await page.waitForFunction(() => document.querySelector('#statusChip')?.textContent.includes('ACTIVE'));
  let state = await getSnapshot(page);
  check(state.state === 'play' && state.player, 'Deploy should transition into active gameplay');
  check(state.activeObjects > 0, 'Interactive environment objects should be present');
  record('Desktop deploy and environment initialization', `${state.activeObjects} interactive objects`);

  await wait(2300);
  state = await getSnapshot(page);
  check(state.enemyCount > 0 && state.firstEnemy, 'First wave should spawn a hostile unit after deployment');
  record('Enemy wave spawning', `${state.enemyCount} hostile units active`);

  const startX = state.player.x;
  await page.keyboard.down('d');
  await wait(450);
  await page.keyboard.up('d');
  state = await getSnapshot(page);
  check(state.player.x > startX + 8, 'WASD movement should change player world position');
  record('Desktop keyboard movement');

  const shotsBefore = state.shotsFired;
  await page.keyboard.down('Space');
  await wait(120);
  await page.keyboard.up('Space');
  state = await getSnapshot(page);
  check(state.shotsFired > shotsBefore, 'Space should fire projectiles');
  record('Desktop keyboard firing');

  await page.locator('#soundBtn').click();
  check((await page.locator('#soundBtn').innerText()).includes('AUDIO OFF'), 'Audio toggle should turn sound off');
  await page.locator('#soundBtn').click();
  check((await page.locator('#soundBtn').innerText()).includes('MUSIC'), 'Audio toggle should turn sound back on');
  record('Desktop audio toggle');

  await page.locator('#pauseBtn').click();
  state = await getSnapshot(page);
  check(state.state === 'pause', 'Pause control should pause the simulation');
  await page.locator('#pauseBtn').click();
  state = await getSnapshot(page);
  check(state.state === 'play', 'Resume control should resume the simulation');
  record('Desktop pause and resume');

  const expectedSectors = ['STONE BRIDGE', 'KALE FORTRESS', 'VODNO RIDGE', 'OLD BAZAAR', 'MATKA CANYON'];
  const devicePositions = [[470,485],[565,570],[625,205],[870,390],[585,135]];
  const deviceMessages = ['BRIDGE ALARM','FORTRESS SIGNAL','CABLE WINCH','MARKET SHUTTERS','RESCUE WINCH'];
  for (let index = 0; index < expectedSectors.length; index++) {
    const sector = await page.evaluate(i => window.__FIELD_OPS_E2E__.selectSector(i), index);
    check(sector.sector === expectedSectors[index], `Sector ${index + 1} name mismatch: ${sector.sector}`);
    check(sector.activeObjects > 0, `Sector ${sector.sector} should build interactive objects`);
  }
  record('All five campaign sectors and their interactive environments', expectedSectors.join(' / '));

  for (let index = 0; index < expectedSectors.length; index++) {
    const before = await getSnapshot(page);
    const after = await page.evaluate(({i,pos}) => {
      window.__FIELD_OPS_E2E__.selectSector(i);
      return window.__FIELD_OPS_E2E__.interactAt(pos[0],pos[1]);
    }, {i:index,pos:devicePositions[index]});
    check(after.usedObjects === 1, `${expectedSectors[index]} field device should be used`);
    check(after.score > before.score && after.supplies === before.supplies + 1, `${expectedSectors[index]} device should award score and supplies`);
    check(after.message.includes(deviceMessages[index]), `${expectedSectors[index]} device effect message missing: ${after.message}`);
  }
  record('All five sector field devices and their unique effects');

  await page.evaluate(() => window.__FIELD_OPS_E2E__.selectSector(0));
  const terrain = await page.evaluate(() => ({
    river: window.__FIELD_OPS_E2E__.terrainAt(300,350),
    bridge: window.__FIELD_OPS_E2E__.terrainAt(550,350)
  }));
  check(terrain.river.speed < terrain.bridge.speed, 'Stone Bridge should provide faster movement than Vardar shallows');
  record('Terrain movement modifiers', `river ${terrain.river.speed}x / bridge ${terrain.bridge.speed}x`);

  let beforeEnv = await getSnapshot(page);
  let afterEnv = await page.evaluate(() => window.__FIELD_OPS_E2E__.interactAt(675,625));
  check(afterEnv.supplies === beforeEnv.supplies + 1 && afterEnv.usedObjects === 1, 'Opening a supply cache should award a supply and consume the cache');
  record('Supply cache interaction');

  beforeEnv = await getSnapshot(page);
  afterEnv = await page.evaluate(() => window.__FIELD_OPS_E2E__.damageObject('crate',3));
  check(afterEnv.dropsCount === beforeEnv.dropsCount + 1, 'Destroying a crate should create a supply drop');
  record('Destructible crate and supply drop');

  afterEnv = await page.evaluate(() => window.__FIELD_OPS_E2E__.damageObject('barrel',2));
  check(afterEnv.message.includes('FUEL DRUM DETONATED'), 'Destroying a fuel drum should trigger its explosion event');
  record('Explosive fuel drum environment');

  await page.evaluate(() => window.__FIELD_OPS_E2E__.selectSector(0));

  await page.locator('#fullBtn').click();
  await page.waitForFunction(() => !!document.fullscreenElement, null, { timeout: 5000 });
  await page.locator('#fullBtn').click();
  await page.waitForFunction(() => !document.fullscreenElement, null, { timeout: 5000 });
  record('Desktop fullscreen enter and exit');

  check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'Desktop layout should not overflow horizontally');
  await page.screenshot({ path: `${OUT}/desktop-gameplay.png`, fullPage: true });
  await context.close();
}

async function runMobileLandscapeFullscreen(browser) {
  const context = await browser.newContext({
    viewport: { width: 915, height: 412 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true
  });
  const page = await context.newPage();
  attachDiagnostics(page, 'mobile-fullscreen-native');
  const response = await page.goto(BASE + 'mobile.html?v=' + VERSION + '&run=mobile-fullscreen', { waitUntil: 'domcontentloaded' });
  check(response?.status() === 200, 'Mobile fullscreen page must return HTTP 200');
  await page.locator('#portrait').waitFor({ state: 'hidden', timeout: 10000 });
  await page.frameLocator('#game').locator('#startBtn').waitFor({ state: 'visible', timeout: 30000 });
  await page.locator('#fullscreenToggle').waitFor({ state: 'visible', timeout: 10000 });
  await page.locator('#fullscreenToggle').click();
  await page.waitForFunction(() => document.fullscreenElement === document.documentElement, null, { timeout: 5000 });
  record('Landscape mobile fullscreen enters on the top-level page');
  await page.screenshot({ path: `${OUT}/mobile-fullscreen-top-level.png`, fullPage: true });
  await page.locator('#fullscreenToggle').click();
  await page.waitForFunction(() => !document.fullscreenElement, null, { timeout: 5000 });
  record('Landscape mobile fullscreen exits from the top-level page');
  await context.close();
}

async function runMobileFullscreenFallback(browser) {
  const context = await browser.newContext({
    viewport: { width: 915, height: 412 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true
  });
  const page = await context.newPage();
  attachDiagnostics(page, 'mobile-fullscreen-fallback');
  const response = await page.goto(BASE + 'mobile.html?v=' + VERSION + '&run=mobile-fallback', { waitUntil: 'domcontentloaded' });
  check(response?.status() === 200, 'Mobile fallback page must return HTTP 200');
  const gameFrame = page.frameLocator('#game');
  await gameFrame.locator('#startBtn').waitFor({ state: 'visible', timeout: 30000 });
  await page.evaluate(() => {
    Object.defineProperty(document.documentElement, 'requestFullscreen', { configurable: true, value: undefined });
    Object.defineProperty(document.documentElement, 'webkitRequestFullscreen', { configurable: true, value: undefined });
  });
  await page.locator('#fullscreenToggle').click();
  check(await page.locator('body').evaluate(el => el.classList.contains('immersive-fallback')), 'Unsupported mobile browsers should activate expanded-view fallback');
  check(await page.locator('#fullscreenStatus').isVisible(), 'Unsupported mobile browsers should show an explanatory fullscreen status');
  check((await page.locator('#fullscreenStatus').innerText()).toLowerCase().includes('not supported'), 'Fallback should explicitly explain that native fullscreen is unsupported');
  record('Mobile unsupported-browser fullscreen fallback');
  await page.locator('#fullscreenToggle').click();
  check(!(await page.locator('body').evaluate(el => el.classList.contains('immersive-fallback'))), 'The fallback view should toggle off with the same top-level button');
  record('Mobile expanded-view fallback toggle');
  await context.close();
}

async function dispatchTouch(cdp, type, points = []) {
  await cdp.send('Input.dispatchTouchEvent', {
    type,
    touchPoints: points.map(p => ({
      id: p.id,
      x: Math.round(p.x),
      y: Math.round(p.y),
      radiusX: 2,
      radiusY: 2,
      force: 1
    }))
  });
}

async function runMobile(browser) {
  // Portrait is tested in its own context; do not resize a portrait mobile
  // emulation into landscape because Chromium can retain portrait orientation.
  const portraitContext = await browser.newContext({
    viewport: { width: 412, height: 915 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true
  });
  const portraitPage = await portraitContext.newPage();
  attachDiagnostics(portraitPage, 'mobile-portrait');
  const portraitResponse = await portraitPage.goto(BASE + 'mobile.html?v=' + VERSION + '&run=mobile-portrait', { waitUntil: 'domcontentloaded' });
  check(portraitResponse?.status() === 200, 'Mobile entry point must return HTTP 200 in portrait');
  await portraitPage.locator('#portrait').waitFor({ state: 'visible', timeout: 10000 });
  check((await portraitPage.locator('#portrait').innerText()).includes('ROTATE TO PLAY'), 'Portrait users should receive the rotate prompt');
  await portraitPage.screenshot({ path: `${OUT}/mobile-portrait-prompt.png`, fullPage: true });
  record('Mobile portrait orientation prompt');

  await portraitPage.locator('#fullscreen').click();
  await portraitPage.waitForFunction(() => document.fullscreenElement === document.documentElement, null, { timeout: 5000 });
  record('Mobile portrait launcher enters top-level fullscreen');
  await portraitPage.evaluate(() => window.__FIELD_OPS_TOGGLE_FULLSCREEN());
  await portraitPage.waitForFunction(() => !document.fullscreenElement, null, { timeout: 5000 });
  record('Mobile portrait fullscreen exits cleanly');
  await portraitContext.close();

  const context = await browser.newContext({
    viewport: { width: 915, height: 412 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true
  });
  const page = await context.newPage();
  attachDiagnostics(page, 'mobile-landscape');
  const response = await page.goto(BASE + 'mobile.html?v=' + VERSION + '&run=mobile-landscape', { waitUntil: 'domcontentloaded' });
  check(response?.status() === 200, 'Mobile entry point must return HTTP 200 in landscape');
  await page.locator('#portrait').waitFor({ state: 'hidden', timeout: 10000 });
  const gameFrame = page.frameLocator('#game');
  await gameFrame.locator('#startBtn').waitFor({ state: 'visible', timeout: 30000 });
  const innerFrame = page.frames().find(frame => frame !== page.mainFrame() && frame.url().includes('index.html'));
  check(!!innerFrame, 'Mobile launcher must load the game in its iframe');
  await innerFrame.waitForFunction(() => !!window.__FIELD_OPS_E2E__, null, { timeout: 10000 });
  check(await innerFrame.evaluate(() => document.documentElement.dataset.fieldOpsE2e === 'ready'), 'Mobile test bridge marker should initialize');
  check(await innerFrame.evaluate(() => matchMedia('(pointer:coarse)').matches), 'Mobile browser must expose coarse-pointer media mode');
  check(await innerFrame.evaluate(() => matchMedia('(orientation:landscape)').matches), 'Mobile browser must be landscape at the game frame');
  check(await innerFrame.evaluate(() => matchMedia('(max-width:950px) and (orientation:landscape)').matches), 'Mobile landscape HUD breakpoint should be active');
  check(await gameFrame.locator('#mobileControls').isVisible(), 'Mobile controls should be visible in landscape');
  check(await gameFrame.locator('#moveJoystick').isVisible(), 'Movement joystick should be visible');
  check(await gameFrame.locator('#aimJoystick').isVisible(), 'Aim-and-fire pad should be visible');
  check(await gameFrame.locator('#mini').count() === 1, 'Tactical mini-map should remain in the document');
  await page.screenshot({ path: `${OUT}/mobile-menu-landscape.png`, fullPage: true });
  record('Mobile landscape layout and touch HUD');

  await gameFrame.locator('#startBtn').click();
  await innerFrame.waitForFunction(() => window.__FIELD_OPS_E2E__.snapshot().state === 'play');
  let state = await getSnapshot(innerFrame);
  check(state.player && state.activeObjects > 0, 'Mobile deployment should initialize the player and environment');
  record('Mobile deploy and game initialization');

  const joyBox = await gameFrame.locator('#moveJoystick').boundingBox();
  check(!!joyBox, 'Movement joystick needs a measurable touch target');
  const beforeMove = state.player;
  const cdp = await context.newCDPSession(page);
  const joyCenter = { x: joyBox.x + joyBox.width / 2, y: joyBox.y + joyBox.height / 2 };
  await dispatchTouch(cdp, 'touchStart', [{ id: 1, ...joyCenter }]);
  await dispatchTouch(cdp, 'touchMove', [{ id: 1, x: joyCenter.x + 28, y: joyCenter.y - 22 }]);
  await wait(500);
  await dispatchTouch(cdp, 'touchEnd');
  state = await getSnapshot(innerFrame);
  check(Math.hypot(state.player.x - beforeMove.x, state.player.y - beforeMove.y) > 8, 'Touch joystick should move the player');
  record('Real touch-event joystick movement');

  const aimBox = await gameFrame.locator('#aimJoystick').boundingBox();
  check(!!aimBox, 'Aim-and-fire pad needs a measurable touch target');
  const aimCenter = { x: aimBox.x + aimBox.width / 2, y: aimBox.y + aimBox.height / 2 };
  const shotsBefore = state.shotsFired;
  await dispatchTouch(cdp, 'touchStart', [{ id: 2, ...aimCenter }]);
  await dispatchTouch(cdp, 'touchMove', [{ id: 2, x: aimCenter.x + 24, y: aimCenter.y - 12 }]);
  await wait(300);
  await dispatchTouch(cdp, 'touchEnd');
  state = await getSnapshot(innerFrame);
  check(state.shotsFired > shotsBefore, 'Holding the touch aim pad should fire at least one shot');
  record('Real touch-event aiming and continuous firing');

  for (const [id, label] of [['touchUse', 'USE'], ['touchPerk', 'PERK'], ['touchCycle', 'SWAP']]) {
    const button = gameFrame.locator('#' + id);
    check(await button.isVisible(), `${label} action should be visible`);
    const box = await button.boundingBox();
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  }
  record('Mobile USE, PERK and SWAP actions');

  await gameFrame.locator('#pauseBtn').click();
  state = await getSnapshot(innerFrame);
  check(state.state === 'pause', 'Mobile pause control should pause the game');
  await gameFrame.locator('#pauseBtn').click();
  state = await getSnapshot(innerFrame);
  check(state.state === 'play', 'Mobile resume control should resume the game');
  record('Mobile pause and resume');

  await gameFrame.locator('#soundBtn').click();
  check((await gameFrame.locator('#soundBtn').innerText()).includes('AUDIO OFF'), 'Mobile sound control should mute audio');
  await gameFrame.locator('#soundBtn').click();
  check((await gameFrame.locator('#soundBtn').innerText()).includes('MUSIC'), 'Mobile sound control should unmute audio');
  record('Mobile audio toggle');

  const expectedSectors = ['STONE BRIDGE', 'KALE FORTRESS', 'VODNO RIDGE', 'OLD BAZAAR', 'MATKA CANYON'];
  for (let index = 0; index < expectedSectors.length; index++) {
    const sector = await innerFrame.evaluate(i => window.__FIELD_OPS_E2E__.selectSector(i), index);
    check(sector.sector === expectedSectors[index], `Mobile sector ${index + 1} mismatch: ${sector.sector}`);
    check(sector.activeObjects > 0, `Mobile sector ${sector.sector} should have interactive objects`);
  }
  record('All five sectors accessible on mobile');

  check(await gameFrame.locator('#fullBtn').isHidden(), 'The nested game fullscreen button should be replaced by the top-level mobile control');
  await page.locator('#fullscreenToggle').click();
  await page.waitForFunction(() => document.fullscreenElement === document.documentElement, null, { timeout: 5000 });
  check(await innerFrame.evaluate(() => !document.fullscreenElement), 'Mobile fullscreen should be owned by the top-level launcher, not only the child iframe');
  await page.screenshot({ path: `${OUT}/mobile-fullscreen.png`, fullPage: true });
  await page.locator('#fullscreenToggle').click();
  await page.waitForFunction(() => !document.fullscreenElement, null, { timeout: 5000 });
  record('Top-level mobile fullscreen button enters and exits native fullscreen');

  check(await innerFrame.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'Mobile game should not overflow horizontally');
  check(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'Mobile launcher should not overflow horizontally');
  await page.screenshot({ path: `${OUT}/mobile-gameplay-landscape.png`, fullPage: true });
  await context.close();
}

const browser = await chromium.launch({ headless: true });
try {
  try { await runDesktop(browser); }
  catch (error) { failures.push(`[desktop suite] ${error.stack || error.message}`); }
  try { await runMobileLandscapeFullscreen(browser); }
  catch (error) { failures.push(`[mobile native fullscreen] ${error.stack || error.message}`); }
  try { await runMobileFullscreenFallback(browser); }
  catch (error) { failures.push(`[mobile fullscreen fallback] ${error.stack || error.message}`); }
  try { await runMobile(browser); }
  catch (error) { failures.push(`[mobile gameplay suite] ${error.stack || error.message}`); }
} finally {
  await browser.close();
}

if (failures.length) {
  console.error('\nE2E FAILURES');
  for (const failure of failures) console.error(failure);
  process.exitCode = 1;
} else {
  console.log(`\nALL ${results.length} TEST GROUPS PASSED`);
  console.log(JSON.stringify(results, null, 2));
}
