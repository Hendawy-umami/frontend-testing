#!/usr/bin/env node
/**
 * Opens pages in a real browser and lists what a user would notice: broken text, a page wider than the screen, the wrong
 * direction, images that don't load, failed or repeated requests, errors in the console, accessibility. It also takes a
 * picture of each page. The API can be made to fail, answer slowly or return nothing, to see what the page shows then.
 *
 * It stops requests that could change data (POST, PUT, PATCH, DELETE), except signing in and searching, and lists them.
 *
 * Usage: node check-pages.mjs <address> [<address> ...] [options]
 *   --lang ar                      the language the page should be in; the browser asks for it too
 *   --sizes 1280x800,375x812       screen sizes (this is the default)
 *   --local name=value             a localStorage value to set before the page opens; --session does it for sessionStorage
 *   --answer "part of address=X"   what the API answers. X is a status (500), offline, slow, a .json file, or the JSON itself
 *   --click "name"                 click a tab, button or link by its name (or a CSS selector) before looking
 *   --time-zone Africa/Cairo       the browser's time zone
 *   --state file                   a saved sign-in
 *   --sign-in                      opens a window where the user signs in, saves the sign-in for --state, and stops
 *   --allow-writes                 lets every request through. Only for an environment where data may change
 *   --out folder                   where the pictures go. By default a new folder in the system's temp folder
 * --local, --session, --answer and --click can be repeated.
 *
 * Needs: Node 18 or later, and Playwright. axe-core is used when it is there. Neither has to be in the project.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------

const stop = (message) => {
  console.error(message);
  process.exit(2);
};
const options = { local: [], session: [], answer: [], click: [] };
const addresses = [];
const args = process.argv.slice(2);
while (args.length) {
  const arg = args.shift();
  if (!arg.startsWith('--')) addresses.push(arg);
  else if (['--sign-in', '--allow-writes'].includes(arg)) options[arg.slice(2)] = true;
  else if (['--local', '--session', '--answer', '--click'].includes(arg)) options[arg.slice(2)].push(args.shift() ?? stop(`${arg} needs a value`));
  else if (['--lang', '--sizes', '--time-zone', '--state', '--out'].includes(arg)) options[arg.slice(2)] = args.shift() ?? stop(`${arg} needs a value`);
  else stop(`Unknown option: ${arg}`);
}
if (!addresses.length) stop('Write the address of at least one page, such as http://localhost:4200/orders');
if (addresses.some((a) => !/^(https?|file):/.test(a))) stop('Write the whole address, with http:// or https://');

const pair = (text) => [text.slice(0, text.indexOf('=')), text.slice(text.indexOf('=') + 1)];
const local = options.local.map(pair);
const session = options.session.map(pair);
const sizes = (options.sizes ?? '1280x800,375x812').split(',').map((size) => size.split('x').map(Number));
if (sizes.some(([width, height]) => !width || !height)) stop('Write sizes as 1280x800,375x812');
const answers = options.answer.map((text) => {
  // The address may hold "=" too, so the answer starts at the last one, or before the JSON
  const at = text.search(/=\s*[[{]/) >= 0 ? text.search(/=\s*[[{]/) : text.lastIndexOf('=');
  const [part, what] = [text.slice(0, at), text.slice(at + 1).trim()];
  if (!part || !what) stop(`Write --answer as "part of the address=500", not "${text}"`);
  if (/^[1-5]\d\d$/.test(what)) return { part, status: Number(what), body: '{"error":{"message":"Answer made up by check-pages"}}' };
  if (what === 'offline' || what === 'slow') return { part, [what]: true };
  if (existsSync(what)) return { part, status: 200, body: readFileSync(what, 'utf8') };
  try {
    JSON.parse(what);
  } catch {
    stop(`"${what}" is not a status, a file or JSON. Windows PowerShell takes the quotes out of JSON, so put it in a file there`);
  }
  return { part, status: 200, body: what };
});

// ---------------------------------------------------------------------------
// The browser
// ---------------------------------------------------------------------------

// Where Playwright may be: the project, this skill, or a folder outside both that is only for this
const ownFolder = join(tmpdir(), 'frontend-testing');
function find(names) {
  for (const from of [process.cwd(), fileURLToPath(import.meta.url), ownFolder, ...(process.env.NODE_PATH ?? '').split(/[:;](?=\/|[A-Z]:|$)/)].filter(Boolean)) {
    for (const name of names) {
      try {
        return createRequire(join(from, 'x.js')).resolve(name);
      } catch {
        // not there, try the next place
      }
    }
  }
  return undefined;
}
const playwrightPath = find(['playwright', '@playwright/test', 'playwright-core']);
if (!playwrightPath) {
  stop(`This needs Playwright, and the project doesn't have it. Install it outside the project, then run this again:
  npm install --prefix "${ownFolder}" playwright-core axe-core
It uses the Chrome or Edge that is already on the computer.`);
}
const { chromium } = createRequire(import.meta.url)(playwrightPath);
const axePath = find(['axe-core']) ?? (find(['@axe-core/playwright']) && createRequire(find(['@axe-core/playwright'])).resolve('axe-core'));
// axe takes a word whose letters join for an icon font, and then skips its colours. That is most Arabic text.
const axe = axePath && readFileSync(axePath, 'utf8').replace(/function _?isIconLigature\((\w+)[^)]*\) \{/, '$&\n if (/[\\u0600-\\u06ff]/.test($1.actualNode.nodeValue)) return false;');

async function openBrowser(headless) {
  for (const channel of [undefined, 'chrome', 'msedge']) {
    try {
      return await chromium.launch({ headless, channel });
    } catch (error) {
      if (!/executable doesn't exist|is not found|not installed|distribution/i.test(error.message)) throw error;
    }
  }
  return stop('No Chrome, Edge or Playwright browser on this computer. Run: npx playwright install chromium');
}

const isLocal = addresses.every((a) => a.startsWith('file:') || /^(localhost|127\.|\[::1\]|0\.0\.0\.0|.+\.localhost$)/.test(new URL(a).hostname));
const signIn = options.state ? JSON.parse(readFileSync(options.state, 'utf8')) : undefined;
const contextOptions = {
  ignoreHTTPSErrors: isLocal, // a development certificate is not a problem of the page
  locale: options.lang,
  timezoneId: options['time-zone'],
  serviceWorkers: 'block',
  storageState: signIn && { cookies: signIn.cookies ?? [], origins: signIn.origins ?? [] },
};

if (options['sign-in']) {
  const browser = await openBrowser(false);
  const context = await browser.newContext(contextOptions);
  const page = await context.newPage();
  await page.goto(addresses[0]);
  console.log('A browser window is open. Sign in there. This goes on by itself, and waits up to five minutes.');
  const start = page.url();
  const deadline = Date.now() + 300_000;
  let since; // signed in means: another address, no password field, and it stays that way
  while (!since || Date.now() - since < 4000) {
    if (Date.now() > deadline || page.isClosed()) stop('Nobody signed in, so nothing was saved.');
    await new Promise((done) => setTimeout(done, 500));
    const signedIn = page.url() !== start && !(await page.locator('input[type=password]:visible').count().catch(() => 1));
    since = signedIn ? since ?? Date.now() : undefined;
  }
  const saved = { ...(await context.storageState()), session: await page.evaluate(() => Object.entries(sessionStorage)) };
  mkdirSync(ownFolder, { recursive: true });
  const file = join(ownFolder, `sign-in-${new URL(page.url()).hostname}.json`);
  writeFileSync(file, JSON.stringify(saved), { mode: 0o600 });
  await browser.close();
  console.log(`Signed in. Add this to the next runs:\n  --state "${file}"\nThe file lets anyone in as this user, so delete it when the testing is over.`);
  process.exit(0);
}

// ---------------------------------------------------------------------------
// What to look for on a page. This runs inside the browser
// ---------------------------------------------------------------------------

function inspect({ lang }) {
  const RIGHT_TO_LEFT = /^(ar|he|fa|ur)\b/;
  const SCRIPTS = { ar: /[\u0600-\u06ff]/, fa: /[\u0600-\u06ff]/, ur: /[\u0600-\u06ff]/, he: /[\u0590-\u05ff]/, hi: /[\u0900-\u097f]/, ml: /[\u0d00-\u0d7f]/, bn: /[\u0980-\u09ff]/, ta: /[\u0b80-\u0bff]/, th: /[\u0e00-\u0e7f]/, zh: /[\u4e00-\u9fff]/, ja: /[\u3040-\u30ff\u4e00-\u9fff]/, ko: /[\uac00-\ud7af]/, ru: /[\u0400-\u04ff]/, el: /[\u0370-\u03ff]/ };
  const NOT_A_KEY = /\.(com|net|org|io|co|uk|sa|eg|ae|gov|edu|app|dev|academy|local|html?|[cm]?[jt]sx?|css|json|xml|pdf|png|jpe?g|svg|gif|webp|docx?|xlsx?|pptx?|csv|zip|md|txt|mp4)$/i;
  const BRANDS = /^(You(Tube)|LinkedIn|Pay(Pal)|Git(Hub|Lab)|WhatsApp|PowerPoint|JavaScript|TypeScript|OneDrive|SharePoint|FaceTime|MasterCard|WordPress|TikTok|SnapChat|DropBox|QuickBooks|FaceBook)$/i;
  const wrong = [];
  const look = [];
  const styleOf = (el) => getComputedStyle(el);
  const visible = (el) => {
    const box = el.getBoundingClientRect();
    return box.width > 0 && box.height > 0 && (el.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true, opacityProperty: true, visibilityProperty: true }) ?? true);
  };
  /** "app-user-card > button.save": enough to find it in the code. */
  const nameOf = (el) => {
    const own = el.tagName.toLowerCase() + (el.id && !/\d{3,}/.test(el.id) ? `#${el.id}` : [...el.classList].filter((c) => /^[a-z][\w-]{2,30}$/i.test(c) && !/^(ng|cdk)-|^css-/.test(c)).slice(0, 2).map((c) => `.${c}`).join(''));
    const component = el.parentElement?.closest('*')?.closest(':not(:not(:defined)):not(html)') && [...function* up() { for (let p = el.parentElement; p; p = p.parentElement) yield p; }()].find((p) => p.tagName.includes('-'));
    return component ? `${component.tagName.toLowerCase()} > ${own}` : own;
  };
  const short = (text) => `"${text.length > 90 ? `${text.slice(0, 87)}...` : text}"`;

  // Every text that a user can read or hear
  const texts = [];
  const walk = (node) => {
    for (const child of node.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        const text = child.textContent.replace(/\s+/g, ' ').trim();
        const holder = child.parentElement ?? node.host;
        if (text && holder && visible(holder)) texts.push({ text, el: holder });
      } else if (child.nodeType === Node.ELEMENT_NODE && !/^(script|style|noscript|template|code|pre|textarea|iframe)$/i.test(child.tagName) && !child.isContentEditable) {
        if (visible(child)) {
          for (const attribute of ['placeholder', 'title', 'aria-label', 'alt']) {
            const text = child.getAttribute(attribute)?.trim();
            if (text) texts.push({ text, el: child, attribute });
          }
        }
        if (child.shadowRoot) walk(child.shadowRoot);
        walk(child);
      }
    }
  };
  walk(document.body);
  const seen = new Set();
  const note = (list, message, { text, el, attribute }) => {
    const line = `${message}: ${short(text)}${attribute ? ` (${attribute})` : ''} in ${nameOf(el)}`;
    if (!seen.has(message + text)) list.push(line);
    seen.add(message + text);
  };
  const script = SCRIPTS[lang?.slice(0, 2)];
  const untranslated = [];
  for (const item of texts) {
    const { text } = item;
    if (/\b(undefined|null|NaN)\b|\[object \w+\]|Invalid Date/.test(text)) note(wrong, 'Broken text', item);
    else if (/\{\{?\s*[A-Za-z_][\w.]*\s*\}?\}/.test(text)) note(look, 'A placeholder that nothing filled', item);
    else if (/^(?:[a-z][\w-]*(?:\.[A-Za-z][\w-]*)+|[A-Z][A-Z0-9_]+(?:\.[A-Z][A-Z0-9_]+)+)$/.test(text) && !NOT_A_KEY.test(text)) note(look, 'Looks like a translation key', item);
    else if (/\b[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\b/i.test(text)) note(look, 'A raw id', item);
    else if (/^[A-Z][a-z]+(?:[A-Z][a-z]+)+$/.test(text) && !BRANDS.test(text)) note(look, 'Looks like a name from the code', item);
    else if (script && !script.test(text) && /[A-Za-z]{4,}/.test(text) && !/[@/\\_\d]|^[A-Z\s&-]+$/.test(text) && !BRANDS.test(text) && !NOT_A_KEY.test(text)) untranslated.push(short(text));
  }
  // "+8%" and "+966 55 123 4567" inside right-to-left text: does the screen keep their order?
  const across = (node, at) => {
    const range = document.createRange();
    range.setStart(node, at);
    range.setEnd(node, at + 1);
    return range.getBoundingClientRect();
  };
  const turned = [];
  for (const { el, attribute } of texts) {
    if (attribute || styleOf(el).direction !== 'rtl') continue;
    for (const node of [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE)) {
      for (const match of node.data.matchAll(/(?<![\w\u0600-\u06ff])[+\-\u2212]\s?\d[\d.,]*%?|\+?\d{2,4}(?:[ -]\d{2,4}){2,}/g)) {
        const first = across(node, match.index);
        const last = across(node, match.index + match[0].search(/\d(?!.*\d)/));
        if (Math.abs(first.top - last.top) < 4 && first.left > last.left + 1) turned.push(match[0]);
      }
    }
  }
  if (turned.length) look.push(`Numbers that turn around in right-to-left text, so the sign or the first part is on the wrong side: ${[...new Set(turned)].slice(0, 5).map(short).join(', ')}`);
  const spread = texts.find(({ text, el, attribute }) => !attribute && /[\u0620-\u064a]{3}/.test(text) && parseFloat(styleOf(el).letterSpacing) > 0.2);
  if (spread) look.push(`Letter spacing on Arabic text pulls joined letters apart: ${short(spread.text)} in ${nameOf(spread.el)}`);
  if (untranslated.length) {
    const some = [...new Set(untranslated)];
    look.push(`Not in ${lang} (names are fine): ${some.slice(0, 8).join(', ')}${some.length > 8 ? `, and ${some.length - 8} more` : ''}`);
  }
  if (!texts.length) wrong.push('The page shows no text at all');

  // Direction and language
  const direction = styleOf(document.body).direction;
  if (lang && RIGHT_TO_LEFT.test(lang) !== (direction === 'rtl')) wrong.push(`The page runs ${direction === 'rtl' ? 'right to left' : 'left to right'}, which is wrong for ${lang}`);
  const pageLang = document.documentElement.lang;
  if (!pageLang) look.push('<html> has no lang, so screen readers guess the language');
  else if (lang && pageLang.slice(0, 2) !== lang.slice(0, 2)) look.push(`<html lang="${pageLang}">, although the page should be in ${lang}`);

  // Layout
  const width = document.documentElement.clientWidth;
  const clipped = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (styleOf(p).overflowX !== 'visible') return true;
    return false;
  };
  const all = [...document.body.querySelectorAll('*')].filter(visible);
  const boxOf = (el) => el.getBoundingClientRect();
  /** The page's width while one part is hidden. */
  const widthWithout = (el) => {
    const style = el.getAttribute('style');
    el.style?.setProperty('display', 'none', 'important');
    const result = document.documentElement.scrollWidth;
    if (style === null) el.removeAttribute('style');
    else el.setAttribute('style', style);
    return result;
  };
  widthWithout(document.body); // the browser may still count where an animation started, until the page is laid out again
  const over = document.documentElement.scrollWidth - width;
  if (over > 1) {
    const rtl = styleOf(document.documentElement).direction === 'rtl'; // only the end side makes a page scroll
    const beyond = (el, edge) => (rtl ? boxOf(el).left < edge.left - 1 : boxOf(el).right > edge.right + 1);
    // The cause sticks out of its own parent. What is inside it only follows
    let cause = [...document.body.querySelectorAll('*')].find((el) => boxOf(el).width && beyond(el, { left: 0, right: width }) && beyond(el, boxOf(el.parentElement)) && widthWithout(el) < over + width);
    // Or it is text or something drawn by the style: go down to the smallest part without which the page fits
    for (let at = document.body; !cause && at;) {
      const parts = [...at.children].filter((child) => widthWithout(child) < over + width);
      if (parts.length === 1) [at] = parts;
      else cause = at;
    }
    wrong.push(`The page is ${over} px wider than the screen${cause === document.body ? '' : `, because of ${nameOf(cause)} (${Math.round(boxOf(cause).width)} px wide)`}`);
  }
  for (const el of all) {
    const style = styleOf(el);
    if (/auto|scroll/.test(style.overflowY) && el.scrollHeight > el.clientHeight + 1 && el.scrollWidth > el.clientWidth + 1 && el.clientHeight > innerHeight / 2 && el.clientWidth > width / 2) {
      wrong.push(`The main area ${nameOf(el)} scrolls sideways by ${el.scrollWidth - el.clientWidth} px`);
    }
  }
  const cut = all.filter((el) => {
    const style = styleOf(el);
    if (style.textOverflow === 'ellipsis' || /auto|scroll/.test(style.overflowX) || el.clientWidth < 8) return false;
    if (!/hidden|clip/.test(style.overflowX) && !/^(button|label|th|td)$/i.test(el.tagName) && el.getAttribute('role') !== 'button') return false;
    return [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE && n.data.trim().length > 1).some((node) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      const [text, box] = [range.getBoundingClientRect(), boxOf(el)];
      return text.right > box.right + 2 || text.left < box.left - 2;
    });
  });
  if (cut.length) look.push(`Text that doesn't fit its box: ${cut.slice(0, 4).map((el) => `${short(el.textContent.replace(/\s+/g, ' ').trim())} in ${nameOf(el)}`).join(', ')}${cut.length > 4 ? `, and ${cut.length - 4} more` : ''}`);
  for (const img of [...document.images].filter((i) => i.getAttribute('src') && i.complete && !i.naturalWidth && i.checkVisibility?.() !== false)) wrong.push(`An image doesn't load: ${short(img.getAttribute('src'))} in ${nameOf(img)}`);
  const busy = all.find((el) => el.matches('[aria-busy="true"], [class*="spinner" i], [class*="skeleton" i], .animate-spin, .animate-pulse'));
  if (busy) look.push(`Still shows a loading sign: ${nameOf(busy)}`);

  const shown = (selector) => [...document.querySelectorAll(selector)].filter(visible).map((el) => el.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const unique = (list) => [...new Set(list)];
  return { wrong, look, headings: unique(shown('h1, h2')).slice(0, 8), messages: unique(shown('[role="alert"], [role="status"], [aria-live="assertive"], [role="alertdialog"]')).slice(0, 6), title: document.title };
}

/** How the page loaded. Runs inside the browser too. */
function measure() {
  const entries = (type) => new Promise((done) => {
    const found = [];
    try {
      new PerformanceObserver((list) => found.push(...list.getEntries())).observe({ type, buffered: true });
    } catch {
      // this browser doesn't measure it
    }
    setTimeout(() => done(found), 100);
  });
  return Promise.all([entries('largest-contentful-paint'), entries('layout-shift')]).then(([paints, shifts]) => ({
    largest: Math.round(paints.at(-1)?.startTime ?? 0),
    shift: Math.round(shifts.filter((s) => !s.hadRecentInput).reduce((sum, s) => sum + s.value, 0) * 100) / 100,
    size: Math.round(performance.getEntriesByType('resource').reduce((sum, r) => sum + (r.transferSize || 0), 0) / 1024),
  }));
}

// ---------------------------------------------------------------------------
// Visit the pages
// ---------------------------------------------------------------------------

const folder = resolve(options.out ?? join(ownFolder, `pages-${new Date().toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-')}`));
mkdirSync(folder, { recursive: true });
const READS = /\/(connect\/token|oauth2?|token|refresh(-?token)?|sign-?in|login|negotiate|search|query|filter|lookups?|graphql)(\/|\?|$)/i;
const browser = await openBrowser(true);
const context = await browser.newContext({ ...contextOptions, viewport: { width: sizes[0][0], height: sizes[0][1] } });
if (local.length || session.length || signIn?.session) {
  await context.addInitScript(({ local, session }) => {
    try {
      local.forEach(([name, value]) => localStorage.setItem(name, value));
      session.forEach(([name, value]) => sessionStorage.getItem(name) ?? sessionStorage.setItem(name, value));
    } catch {
      // a page or frame without storage
    }
  }, { local, session: [...(signIn?.session ?? []), ...session] });
}
const page = await context.newPage();
let visit;
const isApi = (request) => ['xhr', 'fetch'].includes(request.resourceType());
const pathOf = (url) => url.replace(/^https?:\/\/[^/]+/, (origin) => (addresses.some((a) => a.startsWith(origin)) ? '' : origin));

await context.route('**/*', async (route) => {
  const request = route.request();
  let [answer, next] = isApi(request) ? answers.filter(({ part }) => request.url().includes(part)) : [];
  if (answer) visit.madeUp.add(request);
  if (answer?.slow) {
    await new Promise((done) => setTimeout(done, 6000));
    answer = next; // the next one that fits, or else the real server
  }
  if (answer) {
    if (answer.offline) return route.abort('internetdisconnected');
    return route.fulfill({ status: answer.status, contentType: 'application/json', body: answer.body, headers: { 'access-control-allow-origin': request.headers().origin ?? '*', 'access-control-allow-credentials': 'true' } });
  }
  const mayWrite = !['GET', 'HEAD', 'OPTIONS'].includes(request.method()) && !(READS.test(request.url()) && !/\bmutation\b/.test(request.postData() ?? ''));
  if (mayWrite && !options['allow-writes']) {
    visit.stopped.push(`${request.method()} ${pathOf(request.url())}`);
    return route.abort('blockedbyclient');
  }
  return route.continue().catch(() => {}); // the page moved on
});
page.on('request', (request) => {
  if (isApi(request)) visit.requests.push({ request, start: Date.now(), waiting: true });
});
const finish = async (request, failure) => {
  const entry = visit.requests.find((r) => r.request === request);
  if (entry) Object.assign(entry, { waiting: false, ms: Date.now() - entry.start, failure, status: failure ? undefined : (await request.response())?.status() });
  else if (failure && !/ERR_ABORTED|BLOCKED_BY_CLIENT/.test(failure)) visit.files.push(`${pathOf(request.url())} (${failure.replace('net::', '')})`);
};
page.on('requestfinished', (request) => finish(request));
page.on('requestfailed', (request) => finish(request, request.failure()?.errorText ?? 'failed'));
page.on('response', (response) => {
  if (!isApi(response.request()) && response.status() >= 400) visit.files.push(`${pathOf(response.url())} (${response.status()})`);
});
page.on('console', (message) => {
  if (message.type() === 'error' && !/^Failed to load resource/.test(message.text())) visit.console.push(message.text().split('\n')[0].slice(0, 220));
});
page.on('pageerror', (error) => visit.errors.push(`${error.name}: ${error.message}`.split('\n')[0].slice(0, 220)));
page.on('dialog', (dialog) => dialog.dismiss().catch(() => {}));

/** Waits until the API has been quiet for a moment. Some pages never go quiet, so not for ever. */
const failing = answers.some((a) => a.offline || a.status >= 400);
async function settle(limit = 20_000) {
  const deadline = Date.now() + limit;
  const quiet = failing ? 3500 : 800; // many apps wait a second or two and try again before they show an error
  for (let quietSince = Date.now(); Date.now() < deadline && Date.now() - quietSince < quiet;) {
    await new Promise((done) => setTimeout(done, 100));
    if (visit.requests.some((r) => r.waiting)) quietSince = Date.now();
  }
}

/** Waits until the page stops moving: a picture taken halfway through an animation shows problems that aren't there. */
async function stand() {
  let before;
  for (let i = 0; i < 12; i += 1) {
    const now = await page.screenshot({ type: 'jpeg', quality: 30 }).catch(() => undefined);
    if (now && before?.equals(now)) return;
    before = now;
    await new Promise((done) => setTimeout(done, 350));
  }
}

async function click(name) {
  const byRole = ['tab', 'button', 'link', 'menuitem', 'option', 'checkbox', 'radio'].map((role) => page.getByRole(role, { name, exact: true }));
  const candidates = /^[#.[]/.test(name) ? [page.locator(name)] : [...byRole, page.getByText(name, { exact: true }), page.getByText(name)];
  for (const candidate of candidates) {
    if (await candidate.first().isVisible().catch(() => false)) return candidate.first().click({ timeout: 5000 });
  }
  throw new Error('nothing visible has this name');
}

/** Groups a list by a key: the first of each group, and how many there are. */
function countBy(list, key = (item) => item) {
  const groups = new Map();
  for (const item of list) {
    const group = groups.get(key(item));
    if (group) group.count += 1;
    else groups.set(key(item), { first: item, count: 1 });
  }
  return [...groups.values()];
}
const say = (list, max = 12) => [...list.slice(0, max).map((line) => `- ${line}`), ...(list.length > max ? [`- and ${list.length - max} more`] : [])];
let foundWrong = false;
for (const [index, address] of addresses.entries()) {
  const wrong = new Map(); // what -> the sizes it was seen in, and an example
  const look = new Map();
  const add = (map, what, size, example = '') => map.set(what, { sizes: new Set([...(map.get(what)?.sizes ?? []), size]), example: map.get(what)?.example ?? example });
  const pictures = [];
  const summary = [];
  let requests = [];
  const site = new URL(address).origin;
  for (const [width, height] of sizes) {
    const size = `${width}x${height}`;
    visit = { requests: [], files: [], console: [], errors: [], stopped: [], madeUp: new Set() };
    await page.setViewportSize({ width, height });
    const picture = async (label = '') => {
      const file = join(folder, `${index + 1}-${new URL(address).pathname.split('/').filter(Boolean).slice(-3).join('-').replace(/[^\w-]/g, '').slice(0, 60) || 'home'}-${size}${label}.png`);
      const animations = label ? 'allow' : 'disabled'; // "disabled" shows them as they end
      await page.screenshot({ path: file, fullPage: true, animations }).catch(() => page.screenshot({ path: file, animations }));
      pictures.push(file);
    };
    try {
      await page.goto(address, { waitUntil: 'load', timeout: 45_000 });
    } catch (error) {
      add(wrong, `The page doesn't open: ${error.message.split('\n')[0]}`, size);
      continue;
    }
    if (answers.some((a) => a.slow)) {
      await new Promise((done) => setTimeout(done, 1500));
      await picture('-while-loading');
    }
    await settle();
    const numbers = await page.evaluate(measure).catch(() => undefined); // before any picture: taking one paints the page again
    for (const name of options.click) {
      try {
        await click(name);
        await settle(10_000);
      } catch (error) {
        add(wrong, `Could not click "${name}": ${error.message.split('\n')[0]}`, size);
        break;
      }
    }
    await stand();
    await picture();
    const result = await page.evaluate(inspect, { lang: options.lang });

    // What the requests say
    const plainUrl = (url) => url.split('#')[0].replace(/\/$/, '');
    if (!options.click.length && plainUrl(page.url()) !== plainUrl(address)) {
      if (await page.locator('input[type=password]:visible').count()) add(wrong, `The app went to its sign-in page (${page.url()}), so everything here is about that page. Sign in first`, size);
      else summary.push(`- ${size}: the app moved to ${page.url()}`);
    }
    visit.errors.forEach((error) => add(wrong, `An error nobody caught: ${error}`, size));
    for (const { request, status, failure } of visit.requests) {
      if (visit.madeUp.has(request) || (!failure && !(status >= 400)) || /ERR_ABORTED|BLOCKED_BY_CLIENT/.test(failure ?? '')) continue;
      add(wrong, `A request fails: ${request.method()} ${pathOf(request.url())} (${failure ? failure.replace('net::', '') : status})`, size);
    }
    visit.files.filter((file) => !result.wrong.some((what) => what.includes(`"${file.split(' ')[0]}"`))).forEach((file) => {
      if (/^https?:/.test(file) && !file.startsWith(site)) add(look, `A file from another site doesn't load (is this computer online?): ${file}`, size);
      else add(wrong, `A file doesn't load: ${file}`, size);
    });
    result.wrong.forEach((what) => add(wrong, what, size));
    result.look.forEach((what) => add(look, what, size));
    // The same message with another time or number is the same message
    countBy(visit.console, (text) => text.replace(/\d+/g, '0')).forEach(({ first, count }) => add(look, `Error in the console: ${first.replace(/^\[\d{4}-[^\]]*\] /, '')}`, size, count > 1 ? ` (${count} times)` : ''));
    countBy(visit.requests, ({ request }) => `${request.method()} ${request.url()} ${request.postData() ?? ''}`).forEach(({ first, count }) => {
      const what = `${first.request.method()} ${pathOf(first.request.url())}`;
      if (count > 20) add(wrong, `The app keeps sending the same request: ${what}`, size, `, ${count} times while this page was open`);
      else if (count > 1) add(look, `The same request is sent more than once: ${what}`, size, `, ${count} times`);
    });
    countBy(visit.stopped).forEach(({ first }) => add(look, `Stopped, because it could change data: ${first}`, size));
    if (visit.requests.some((r) => r.waiting)) add(look, `Still waiting for an answer after 20 seconds: ${visit.requests.filter((r) => r.waiting).map((r) => pathOf(r.request.url())).slice(0, 3).join(', ')}`, size);

    if (axe) {
      try {
        await page.evaluate(axe);
        const { violations } = await page.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'], resultTypes: ['violations'] }));
        for (const { impact, help, id, nodes } of violations) {
          const colours = (node) => node.any?.[0]?.data;
          const [worst] = [...nodes].sort((a, b) => (colours(a)?.contrastRatio ?? 0) - (colours(b)?.contrastRatio ?? 0));
          const html = worst.html.replace(/\s+(_ng[\w-]+|ng-[\w-]+|data-v-\w+)="[^"]*"/g, '').replace(/\s+/g, ' ');
          const { fgColor, bgColor, contrastRatio, expectedContrastRatio } = colours(worst) ?? {};
          const why = contrastRatio ? ` (${fgColor} on ${bgColor} is ${contrastRatio}:1, and needs ${expectedContrastRatio})` : '';
          add(look, `Accessibility, ${impact}: ${help} (${id})`, size, `, ${nodes.length} place(s) such as ${html.length > 140 ? `${html.slice(0, 137)}...` : html}${why}`);
        }
      } catch (error) {
        add(look, `Accessibility could not be checked: ${error.message.split('\n')[0]}`, size);
      }
    }
    requests = visit.requests;
    for (const { part, offline, status } of answers) {
      const asked = [...visit.madeUp].some((request) => request.url().includes(part));
      if (!asked) summary.push(`- ${size}: NOTHING ASKED FOR "${part}", so that made-up answer was not used`);
      else if ((offline || status >= 400) && !result.messages.length) add(look, `"${part}" failed as you asked, and no alert or status message appeared. Does the picture say that something failed, or does the page look empty?`, size);
    }
    if (result.title || result.headings.length) summary.push(`- ${size}: title "${result.title}", headings: ${result.headings.map((h) => `"${h.slice(0, 80)}"`).join(', ') || 'none'}${result.messages.length ? `, messages: ${result.messages.map((m) => `"${m.slice(0, 160)}"`).join(', ')}` : ''}`);
    if (numbers) summary.push(`  Largest part painted after ${numbers.largest} ms, layout shift ${numbers.shift}, ${numbers.size} KB loaded (on this computer)`);
  }

  const lines = (map) => [...map].map(([what, { sizes: seen, example }]) => `${what}${example}${seen.size < sizes.length ? ` [${[...seen].join(', ')}]` : ''}`);
  console.log([
    `# ${address}`, '',
    `${options.lang ? `Language ${options.lang}. ` : ''}${answers.length ? `Made-up answers for: ${answers.map((a) => a.part).join(', ')}. ` : ''}${options.click.length ? `Clicked: ${options.click.join(', ')}. ` : ''}${axe ? '' : 'Accessibility was not checked, because axe-core is not installed. '}`.trim(),
    ...summary, '- Pictures:', ...pictures.map((p) => `  - ${p}`),
    ...(wrong.size ? ['', '## Users see something wrong', ...say(lines(wrong), 25)] : ['', 'Nothing wrong found by itself. Look at the pictures too.']),
    ...(look.size ? ['', '## Worth a look', ...say(lines(look), 40)] : []),
    ...(requests.length ? ['', `## Requests to the API (${sizes.at(-1).join('x')})`, ...say(countBy(requests, (r) => `${r.request.method()} ${r.request.url()} ${r.status}`).map(({ first: r, count }) => `${r.status ?? (/BLOCKED_BY_CLIENT/.test(r.failure ?? '') ? 'stopped' : r.failure?.replace('net::', '')) ?? 'no answer'} ${r.request.method()} ${pathOf(r.request.url()).slice(0, 200)}${r.ms ? ` (${r.ms} ms)` : ''}${count > 1 ? `, ${count} times` : ''}${visit.madeUp.has(r.request) ? ' (made up)' : ''}`), 30)] : []),
    '',
  ].filter((line, i, list) => line !== '' || list[i - 1] !== '').join('\n'));
  foundWrong ||= wrong.size > 0;
}
await browser.close();
process.exitCode = foundWrong ? 1 : 0;
