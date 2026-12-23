#!/usr/bin/env node
/**
 * Lists what a front end already has for testing. Without --feature it covers the whole project: stack, features,
 * tests by type, what the tests can't see, commands, CI, testing docs, and risky spots in the code. With --feature it
 * lists the files and tests of that one feature, and the command that runs them.
 *
 * Read-only. It opens files and prints a report. It never runs, installs or changes anything, and it prints the
 * names of config and env files, never their contents.
 *
 * Usage: node scan.mjs [project-folder] [--feature name]
 * Needs: Node 18 or later, no packages.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join, posix, resolve } from 'node:path';

const args = process.argv.slice(2);
const flag = args.indexOf('--feature');
const wanted = flag >= 0 ? args.splice(flag, 2)[1] : undefined;
if (flag >= 0 && !wanted) {
  console.error('Write the feature name after --feature');
  process.exit(2);
}
const root = resolve(args[0] ?? '.');
if (!existsSync(root) || !statSync(root).isDirectory()) {
  console.error(`Not a folder: ${root}`);
  process.exit(2);
}

// ---------------------------------------------------------------------------
// What to look for
// ---------------------------------------------------------------------------

const TYPES = {
  static: 'Static checks (types, lint)',
  component: 'Unit and component',
  contract: 'Contract with the API',
  e2e: 'End-to-end (browser)',
  smoke: 'Smoke',
  forms: 'Forms',
  access: 'Routes and permissions',
  languages: 'Translation and RTL',
  a11y: 'Accessibility',
  visual: 'Visual',
  sizes: 'Screen sizes',
  browsers: 'Other browsers',
  speed: 'Speed and size',
  security: 'Security',
  coverage: 'Coverage tool',
};
const SKIP_DIRS = new Set(['node_modules', 'bower_components', 'dist', 'build', 'out', 'coverage', 'vendor', 'test-results', 'playwright-report', 'storybook-static', 'www']);
const KEEP_DOT_DIRS = new Set(['.github', '.gitlab', '.circleci', '.azuredevops', '.storybook']);

const FRAMEWORKS = { '@angular/core': 'Angular', next: 'Next.js', nuxt: 'Nuxt', react: 'React', vue: 'Vue', svelte: 'Svelte', '@sveltejs/kit': 'SvelteKit', astro: 'Astro', 'solid-js': 'Solid', 'react-native': 'React Native', '@angular/ssr': 'Angular server rendering' };
const TOOLS = [
  ['static', 'ESLint', /^(eslint|angular-eslint|@angular-eslint\/.+)$/], ['static', 'Biome', /^@biomejs\/biome$/], ['static', 'Prettier', /^prettier$/],
  ['static', 'Stylelint', /^stylelint$/], ['static', 'TypeScript', /^typescript$/],
  ['component', 'Vitest', /^vitest$/], ['component', 'Jest', /^jest$/], ['component', 'Jasmine', /^jasmine(-core)?$/], ['component', 'Karma', /^karma$/],
  ['component', 'Mocha', /^mocha$/], ['component', 'Testing Library', /^@testing-library\/(?!jest-dom)/], ['component', 'Storybook', /^storybook$/],
  ['contract', 'API client generated from OpenAPI', /^(openapi-typescript|@openapitools\/openapi-generator-cli|ng-openapi-gen|orval|swagger-typescript-api|@hey-api\/openapi-ts|nswag)$/],
  ['contract', 'Pact', /^@pact-foundation\/pact$/],
  ['e2e', 'Playwright', /^@playwright\/test$/], ['e2e', 'Cypress', /^cypress$/], ['e2e', 'WebdriverIO', /^(webdriverio|@wdio\/cli)$/], ['e2e', 'Protractor (retired)', /^protractor$/],
  ['visual', 'Percy', /^@percy\//], ['visual', 'Chromatic', /^chromatic$/], ['visual', 'BackstopJS', /^backstopjs$/], ['visual', 'jest-image-snapshot', /^jest-image-snapshot$/],
  ['a11y', 'axe', /^(axe-core|@axe-core\/.+|jest-axe|vitest-axe|cypress-axe)$/], ['a11y', 'Pa11y', /^pa11y(-ci)?$/], ['a11y', 'lint rules', /^eslint-plugin-(jsx-a11y|vuejs-accessibility)$/],
  ['speed', 'Lighthouse', /^(lighthouse|@lhci\/cli)$/], ['speed', 'bundle analyser', /^(source-map-explorer|webpack-bundle-analyzer|size-limit|bundlesize)$/],
  ['security', 'Snyk', /^snyk$/], ['security', 'audit-ci', /^audit-ci$/], ['security', 'DOMPurify', /^(isomorphic-)?dompurify$/],
  ['coverage', 'coverage reporter', /^(@vitest\/coverage-.+|nyc|c8|karma-coverage)$/],
];

const CODE = /\.(tsx?|jsx?|mjs|vue|svelte)$/i;
const TEMPLATE = /\.(html|vue|svelte|tsx|jsx)$/i;
const STYLE = /\.(css|scss|sass|less|vue|svelte)$/i;
const NOT_SOURCE = /\.(d|config|stories|mock)\.\w+$|(^|\/)(mocks?|__mocks__|testing|fixtures?)\/|(^|\/)mock-[^/]+$|^(docs?|scripts|tools|deploy)\//i;
const TEST_FILE = /\.(spec|test|cy|e2e|e2e-spec)\.[cm]?[jt]sx?$|(^|\/)__tests__\/[^/]+\.[cm]?[jt]sx?$/i;
const E2E_PATH = /(^|\/)(e2e|cypress|playwright|end-to-end)\/|\.(cy|e2e|e2e-spec)\./i;
const ONLY_CREATED = /^(should )?(be )?(created?|creates?( the)?|exists?|be defined|be truthy|compiles?|mounts?|instantiates?)( (the |an? )?(app|component|service|instance|successfully|correctly|page|pipe|directive))*\.?$/i;

/** "User Roles" and "user-role" are the same name. */
const plain = (text) => text.toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]/g, '').replace(/ies$/, 'y').replace(/s$/, '');

// Folder names that say how code is organised, not what it is about.
const STRUCTURE = new Set(`src source app apps lib libs packages features feature modules module pages page views view screens routes
  components component containers container widgets ui layout layouts shared common core internal public assets styles style
  services service data data-access api apis http models model types interfaces entities dtos dto mappers utils util helpers
  hooks composables store state guard interceptors resolvers pipes directives constants enums config environments
  dialogs modals forms validators i18n locales testing test e2e specs controls sections partials`.split(/\s+/).map(plain));
// Of those, the ones that hold what every feature uses.
const SHARED = new Set(['shared', 'common', 'core', 'ui', 'layout'].map(plain));

const CI_FILE = /^(\.github\/workflows\/[^/]+\.ya?ml|\.gitlab-ci\.ya?ml|(.*\/)?azure-pipelines[^/]*\.ya?ml|\.azuredevops\/.+\.ya?ml|(.*\/)?Jenkinsfile|bitbucket-pipelines\.ya?ml|\.circleci\/config\.ya?ml)$/i;
const RUNS_TESTS = /\b(ng\s+test|vitest|jest|playwright\s+test|cypress\s+run|karma\s+start|mocha|wdio\s+run|node\s+--test)\b/i;
const LANGUAGE_FILE = /(^|\/)(i18n|locales?|lang|languages?|translations?|messages|l10n)\/(.+\/)?([a-z]{2,3}(?:[-_][A-Za-z]{2,4})?)(\/[^/]+)?\.(json|ts|js|ya?ml|xlf)$/;
const RIGHT_TO_LEFT = /^(ar|he|fa|ur)\b/;

// Spots in the code that deserve a test or a look: [title, files to read, pattern]
const RISKS = [
  ['HTML put on the page without the framework\'s protection', CODE, /bypassSecurityTrust(Html|Script|Url|ResourceUrl)|dangerouslySetInnerHTML|\bv-html=|\{@html\b/],
  ['Sign-in tokens kept in localStorage, where any script on the page can read them', CODE, /localStorage\.setItem\(\s*[^,)]*token/i],
  ['A click on something the keyboard can\'t reach (a div, span, row or image)', TEMPLATE, /<(div|span|li|td|tr|p|i|img|svg)\b(?![^>]*\b(role|tabindex)\b)[^>]*(\(click\)|@click|onClick|on:click)=/],
  ['Images without alternative text', TEMPLATE, /<img\b(?![^>]*\balt\b)(?![^>]*\.\.\.)[^>]*>/],
  ['A failed request turned into an empty list, so the user reads "no data" instead of an error', CODE, /catchError\(\s*(?:\([^()]*\)|\w+)\s*=>\s*(?:\{\s*return\s+)?of\(\s*(?:\[\s*\]|\{[^}]{0,80}\[\s*\])|\.catch\(\s*\(?\s*\w*\s*\)?\s*=>\s*(?:\[\s*\]|\(\{[^}]{0,80}\[\s*\])/],
  ['A day taken from toISOString(), which gives the day before in places ahead of UTC (Cairo, Riyadh)', CODE, /toISOString\(\)\s*\.\s*(?:split\(\s*['"]T['"]\s*\)\s*\[\s*0\s*\]|(?:slice|substring|substr)\(\s*0\s*,\s*10\s*\))/],
  ['A repeating timer with nothing that stops it', CODE, /^(?![\s\S]*(?:clearInterval|takeUntil|unsubscribe))[\s\S]*\bsetInterval\(/],
];
const LEFT_RIGHT_CLASS = /["'\s](?:-?m[lr]|p[lr])-(?:\d|\[|auto)|["'\s]text-(?:left|right)["'\s]|["'\s]-?(?:left|right)-(?:\d|\[)|["'\s](?:border|rounded)-[lr](?:-|["'\s])/;
const LEFT_RIGHT_STYLE = /(?:^|[\s;{])(?:(?:margin|padding|border)-(?:left|right)|left|right)\s*:|text-align\s*:\s*(?:left|right)|float\s*:\s*(?:left|right)/;

// ---------------------------------------------------------------------------
// Collect
// ---------------------------------------------------------------------------

/** Every file under the project, with "/" separators. Folders with their own .git are listed, not entered. */
function walk() {
  const found = [];
  const nested = [];
  const pending = [''];
  while (pending.length) {
    const dir = pending.pop();
    let entries;
    try {
      entries = readdirSync(join(root, dir), { withFileTypes: true });
    } catch {
      continue; // no permission, or the folder went away
    }
    if (dir && entries.some((e) => e.name === '.git')) {
      nested.push(dir);
      continue;
    }
    for (const entry of entries) {
      const path = dir ? `${dir}/${entry.name}` : entry.name;
      const name = entry.name.toLowerCase();
      if (entry.isFile()) found.push(path);
      else if (entry.isDirectory() && !SKIP_DIRS.has(name) && (!name.startsWith('.') || KEEP_DOT_DIRS.has(name))) pending.push(path);
    }
  }
  return { files: found.sort(), nested: nested.sort() };
}

const read = (path) => {
  try {
    return readFileSync(join(root, path), 'utf8').replace(/^\uFEFF/, '');
  } catch {
    return '';
  }
};
const unreadable = [];
const readJson = (path) => {
  try {
    return JSON.parse(read(path));
  } catch {
    unreadable.push(path);
    return {};
  }
};
const folder = (path) => (posix.dirname(path) === '.' ? '' : posix.dirname(path));
const inside = (dir) => (path) => dir === '' || path.startsWith(`${dir}/`);
const quote = (path) => (/[\s*()[\]]/.test(path) ? `"${path}"` : path);
const at = (dir, command) => (dir ? `cd ${quote(dir)} && ${command}` : command);
const few = (list, max) => list.slice(0, max).join(', ') + (list.length > max ? `, and ${list.length - max} more` : '');
const depth = (path) => path.split('/').length;
const shallowFirst = (a, b) => depth(a) - depth(b) || a.localeCompare(b);

const { files, nested } = walk();
const stacks = new Map(); // label -> where it was seen
const commands = new Map(); // command -> what it runs
const found = Object.fromEntries(Object.keys(TYPES).map((type) => [type, { count: 0, signs: new Set() }]));
const addSign = (type, text) => found[type].signs.add(text);

// Packages
const testScripts = new Set();
const runners = new Set();
const everyDependency = new Set();
for (const path of files.filter((f) => basename(f) === 'package.json')) {
  const pkg = readJson(path);
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const names = Object.keys(deps);
  names.forEach((name) => everyDependency.add(name));
  for (const [dep, label] of Object.entries(FRAMEWORKS)) {
    if (deps[dep] && !(dep === 'react' && (deps.next || deps['react-native'])) && !(dep === 'vue' && deps.nuxt)) stacks.set(`${label} ${deps[dep]}`, path);
  }
  TOOLS.forEach(([type, label, pattern]) => names.some((n) => pattern.test(n)) && addSign(type, label));
  ['vitest', 'jest', 'karma'].filter((r) => deps[r]).forEach((r) => runners.add(r));
  const locks = [['pnpm-lock.yaml', 'pnpm'], ['yarn.lock', 'yarn'], ['bun.lock', 'bun'], ['bun.lockb', 'bun']];
  const manager = locks.find(([lock]) => files.includes(posix.join(folder(path), lock)) || files.includes(lock))?.[1] ?? 'npm';
  for (const [name, command] of Object.entries(pkg.scripts ?? {})) {
    const isTest = RUNS_TESTS.test(command) || /^(test|e2e)(:|$)/.test(name);
    if (isTest) testScripts.add(name);
    if (isTest || /lint|check|audit|verify|coverage|smoke|a11y|i18n|rtl|visual|screens?[:_-]/i.test(name)) commands.set(at(folder(path), `${manager} run ${name}`), command);
    for (const [type, pattern] of [['languages', /i18n|locale|translat|rtl/i], ['smoke', /smoke/i], ['visual', /visual|screenshot|screens?[:_-]/i], ['a11y', /a11y|accessib/i], ['contract', /contract|openapi|swagger|backend/i], ['speed', /lighthouse|bundle|size/i]]) {
      if (pattern.test(name)) addSign(type, `script "${name}"`);
    }
  }
}
const angular = files.includes('angular.json') ? read('angular.json') : '';
const angularRunner = /:karma"/.test(angular) || (runners.has('karma') && !/unit-test"/.test(angular)) ? 'karma' : 'vitest';
if (/"budgets"/.test(angular)) addSign('speed', 'size budgets in angular.json');

// Playwright and its settings
const playwrightConfigs = files.filter((f) => /^playwright[^/]*\.config\.[cm]?[jt]s$/i.test(basename(f)));
const playwrightDirs = [];
for (const path of playwrightConfigs) {
  const text = read(path);
  const testDir = text.match(/testDir\s*:\s*['"`]([^'"`]+)['"`]/)?.[1];
  const dir = testDir && posix.join(folder(path), testDir).replace(/\/$/, '');
  if (dir && dir !== '.') playwrightDirs.push(dir);
  if (/webkit|firefox|Safari/i.test(text)) addSign('browsers', `more than one browser in ${path}`);
  if (/devices\[\s*['"](iPhone|iPad|Pixel|Galaxy)/i.test(text)) addSign('sizes', `phone or tablet in ${path}`);
  if (/locale\s*:\s*['"]ar|rtl/i.test(text)) addSign('languages', `Arabic or RTL run in ${path}`);
}
if (everyDependency.has('@playwright/test') && ![...commands.values()].some((c) => /playwright\s+test/.test(c))) commands.set('npx playwright test', 'all Playwright tests');

// Every test file, opened once
const testFiles = files.filter((f) => TEST_FILE.test(f));
const isTest = new Set(testFiles);
const tests = new Map(); // path -> what is in it
for (const path of testFiles) {
  const text = read(path);
  const names = [...text.matchAll(/^\s*(?:it|test)(?:\.each\([\s\S]{0,400}?\))?\s*\(\s*(['"`])(.*?)\1/gm)].map((m) => m[2].trim());
  const e2e = E2E_PATH.test(path) || playwrightDirs.some((dir) => inside(dir)(path)) || /from ['"]@playwright\/test['"]/.test(text);
  tests.set(path, {
    e2e,
    onlyCreated: !e2e && names.length > 0 && names.every((name) => ONLY_CREATED.test(name)),
    schema: /\bNO_ERRORS_SCHEMA\b/.test(text),
    replaced: /overrideTemplate\(|overrideComponent\([\s\S]{0,200}?template\s*:/.test(text),
    fakeTexts: /provide:\s*\w*(?:I18n|Transl)\w*\s*,\s*useValue/.test(text),
    fakeServer: /HttpTestingController|provideHttpClientTesting|HttpClientTestingModule|setupServer\(|from ['"]msw/.test(text),
    focused: /^\s*(fdescribe|fit|(?:describe|it|test)\.only)\s*\(/m.test(text),
    skipped: (text.match(/^\s*(xdescribe|xit|(?:describe|it|test)\.(?:skip|todo|fixme))\s*\(/gm) ?? []).length,
  });
  found[e2e ? 'e2e' : 'component'].count += 1;
  if (/toHaveScreenshot|toMatchImageSnapshot/.test(text)) addSign('visual', 'screenshots compared in tests');
  if (/AxeBuilder|toHaveNoViolations|injectAxe/.test(text)) addSign('a11y', 'axe runs in tests');
  if (/setViewportSize|cy\.viewport/.test(text)) addSign('sizes', 'tests that change the screen size');
  if (/@smoke\b/.test(text)) addSign('smoke', '@smoke tag');
}
for (const [type, pattern, label] of [
  ['forms', /form|validator|validation/i, 'forms or validation'],
  ['access', /guard|permission|role|routes?\b|routing|access/i, 'routes, guards or permissions'],
  ['languages', /i18n|rtl|locale|translat|arabic/i, 'translation or RTL'],
  ['a11y', /a11y|accessib/i, 'accessibility'],
  ['security', /sanitiz|xss|security/i, 'security'],
  ['smoke', /smoke/i, 'smoke'],
]) {
  const count = testFiles.filter((f) => pattern.test(basename(f)) && !tests.get(f).onlyCreated).length;
  if (count) addSign(type, `${count} test file(s) named after ${label}`);
}
if (files.some((f) => /^\.github\/dependabot\.ya?ml$|(^|\/)renovate\.json5?$/.test(f))) addSign('security', 'dependency updates');

/** What a green run of these test files says nothing about. */
function blindSpots(paths) {
  const all = paths.map((path) => ({ path, ...tests.get(path) }));
  const unit = all.filter((t) => !t.e2e);
  const count = (list, key) => list.filter((t) => t[key]).length;
  const lines = [];
  if (count(unit, 'onlyCreated')) lines.push(`- What the code does: ${count(unit, 'onlyCreated')} of ${unit.length} test files only check that a component or service is created`);
  const browserMode = /"browsers"\s*:/.test(angular) || files.some((f) => /^vitest[^/]*\.config\.[cm]?[jt]s$/.test(basename(f)) && /browser\s*:\s*\{/.test(read(f)));
  if (unit.length && !browserMode && (angular ? angularRunner === 'vitest' : runners.has('vitest') || runners.has('jest'))) lines.push('- Layout: component tests run without a real screen (jsdom), so overlap, overflow, RTL and small screens are invisible to them');
  if (count(unit, 'fakeServer')) lines.push(`- The real API: ${count(unit, 'fakeServer')} test file(s) talk to a fake one, so they don't notice when the real answer changes`);
  if (count(unit, 'fakeTexts')) lines.push(`- The real texts: ${count(unit, 'fakeTexts')} test file(s) replace the translation service, so a wrong key or an open {name} looks right to them`);
  if (count(unit, 'replaced')) lines.push(`- The real template: ${count(unit, 'replaced')} test file(s) replace it with another one`);
  if (count(unit, 'schema')) lines.push(`- Unknown child components and inputs: ${count(unit, 'schema')} test file(s) switch those errors off`);
  if (count(all, 'focused')) lines.push(`- Almost everything: ${count(all, 'focused')} file(s) use .only, fit or fdescribe, which stops the other tests (${few(all.filter((t) => t.focused).map((t) => t.path), 3)})`);
  const skipped = all.reduce((sum, t) => sum + t.skipped, 0);
  if (skipped) lines.push(`- ${skipped} skipped test(s)`);
  return lines;
}

// CI
const ciFiles = files.filter((f) => CI_FILE.test(f));
const ciWithTests = ciFiles.filter((path) => read(path).split(/\r?\n/).filter((line) => !/^\s*(#|\/\/)/.test(line)).some((line) => RUNS_TESTS.test(line)
  || [...line.matchAll(/\b(?:npm|pnpm|yarn|bun)\s+(?:run\s+|run-script\s+)?([\w:.-]+)/g)].some(([, name]) => name === 't' || name === 'test' || testScripts.has(name))));

// ---------------------------------------------------------------------------
// Features: what the code is about, taken from its folders
// ---------------------------------------------------------------------------

const sources = files.filter((f) => CODE.test(f) && !isTest.has(f) && !NOT_SOURCE.test(f) && !E2E_PATH.test(f) && /\//.test(f) && !/^(public|supabase)\//i.test(f));
const isStructure = (name) => STRUCTURE.has(plain(name)) || /^[([@_]/.test(name);
const SHARED_CODE = 'shared code';
const isShared = (path) => {
  const dirs = path.split('/').slice(0, -1);
  const first = dirs.findIndex((name) => !isStructure(name));
  return (first < 0 ? dirs : dirs.slice(0, first)).some((name) => SHARED.has(plain(name)));
};
const mostlyShared = sources.filter(isShared).length > sources.length / 2; // then "shared" is just where this project keeps its code

/** The meaningful folders of a path, outermost first: "operations", "certificates". */
const topics = (path) => (!mostlyShared && isShared(path) ? [SHARED_CODE] : path.split('/').slice(0, -1).filter((name) => !isStructure(name)));
function listFeatures() {
  const features = new Map();
  const add = (name, path) => {
    const key = plain(name) || name;
    if (!features.has(key)) features.set(key, { name, sources: [], tests: [], e2e: [] });
    features.get(key).sources.push(path);
  };
  sources.forEach((f) => topics(f)[0] && add(topics(f)[0], f));
  // A folder that holds a large share of the project is an area, not a feature: list what is inside it.
  for (const [key, area] of [...features]) {
    if (area.name === SHARED_CODE || (area.sources.length < 300 && area.sources.length < 0.4 * sources.length)) continue;
    const parts = new Map();
    for (const path of area.sources) {
      const inner = topics(path)[1];
      if (inner) parts.set(plain(inner), { name: inner, sources: [...(parts.get(plain(inner))?.sources ?? []), path] });
    }
    if ([...parts.values()].filter((part) => part.sources.length >= 5).length < 4) continue; // its parts are components, not features
    features.delete(key);
    const rest = area.sources.filter((f) => !topics(f)[1]);
    if (rest.length) features.set(key, { name: area.name, sources: rest, tests: [], e2e: [] });
    for (const [inner, part] of parts) features.set(`${key}/${inner}`, { name: `${area.name}/${part.name}`, sources: part.sources, tests: [], e2e: [] });
  }
  for (const path of testFiles) {
    const [first, second] = topics(path).map(plain);
    const own = features.get(`${first}/${second}`) ?? features.get(first);
    if (tests.get(path).e2e) {
      const name = plain(basename(path).replace(/\..*$/, ''));
      const key = [...features.keys()].filter((k) => k.split('/').pop().length > 3 && (name.includes(k.split('/').pop()) || topics(path).map(plain).some((t) => t.includes(k.split('/').pop())))).sort((a, b) => b.length - a.length)[0];
      if (key) features.get(key).e2e.push(path);
    } else own?.tests.push(path);
  }
  return [...features.values()].sort((a, b) => b.sources.length - a.sources.length || a.name.localeCompare(b.name));
}
const features = listFeatures();

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

const out = [];
const section = (title, lines) => lines.length && out.push('', `## ${title}`, ...lines);
if (wanted) reportFeature();
else reportProject();
console.log(out.join('\n'));

/** The command that runs only the component tests in these folders. */
function runTests(dirs) {
  const some = dirs.slice(0, 8);
  const more = dirs.length > some.length ? ` (${dirs.length - some.length} more folders are left out)` : '';
  if (!angular) return `\`${runners.has('jest') ? 'npx jest' : 'npx vitest run'} ${some.map(quote).join(' ')}\`${more}`;
  const options = some.map((dir) => `--include "${dir}/**/*.spec.ts"`).join(' ');
  return `\`npx ng test ${angularRunner === 'karma' ? '--watch=false --browsers=ChromeHeadless' : '--no-watch'} ${options}\`${more}`;
}

/** The files, tests and commands of one feature. */
function reportFeature() {
  const key = plain(wanted.split('/').pop());
  const area = wanted.includes('/') ? plain(wanted.split('/')[0]) : undefined;
  const parts = (f) => f.split('/').slice(0, -1).map(plain);
  const candidates = files.filter((f) => key && (CODE.test(f) || TEMPLATE.test(f) || STYLE.test(f) || /\.md$/i.test(f)) && (!area || parts(f).includes(area)));
  const isCode = (f) => CODE.test(f) || TEMPLATE.test(f);
  const inFolder = candidates.filter((f) => parts(f).includes(key));
  const byName = candidates.filter((f) => !parts(f).includes(key) && (plain(basename(f).replace(/\..*$/, '')).includes(key) || (key.length > 4 && parts(f).some((part) => part.includes(key)))));
  const hasFolder = inFolder.some((f) => isCode(f) && !isTest.has(f));
  const mine = hasFolder ? inFolder : [...inFolder, ...byName].sort();
  const elsewhere = hasFolder ? byName : [];
  if (!mine.some(isCode)) {
    const close = features.filter((f) => plain(f.name).includes(key.slice(0, 4))).map((f) => f.name);
    out.push(`Nothing in this project is named "${wanted}".`);
    if (close.length) out.push(`Close names: ${few(close, 10)}`);
    out.push(`Features: ${few(features.map((f) => f.name), 40)}`);
    process.exitCode = 1;
    return;
  }
  out.push(`# Feature: ${wanted}`, '', 'Found by folder and file name. Follow the routes and imports to find what has another name.');
  const own = mine.filter((f) => isTest.has(f));
  const unit = own.filter((f) => !tests.get(f).e2e);
  const e2e = own.filter((f) => tests.get(f).e2e);
  const rest = new Set(mine.filter((f) => !isTest.has(f)));
  const size = rest.size;
  const lines = [];
  for (const [title, pattern] of [
    ['Docs', /\.md$/i],
    ['Routes', /routes?\.\w+$|routing[^/]*$|(^|\/)(page|layout)\.[jt]sx?$/i],
    ['Guards and permissions', /guard|permission/i],
    ['Forms and validation', /form|validator|validation|schema/i],
    ['Dialogs', /dialog|modal|drawer/i],
    ['Pages', /(^|\/)(pages|views|screens)\/|\.page\.|-page\./i],
    ['Components', /\/components?\/|\.component\.|\.(vue|svelte|tsx|jsx)$/i],
    ['API clients and mapping', /api|client|mapper|dto|repository/i],
    ['State and services', /store|state|service|facade|hook|\/use[A-Z]/],
    ['Styles', STYLE],
  ]) {
    // One line per component: its template and styles sit next to it
    const group = [...rest].filter((f) => pattern.test(f)).sort(shallowFirst);
    group.forEach((f) => rest.delete(f));
    const shown = group.filter((f) => !/\.(html|s?css|sass|less)$/i.test(f) || !group.includes(f.replace(/\.\w+$/, '.ts')));
    if (group.length) lines.push(`- ${title} (${shown.length}): ${few(shown, 6)}`);
  }
  if (rest.size) lines.push(`- Other (${rest.size}): ${few([...rest].sort(shallowFirst), 6)}`);
  section(`Files (${size})`, lines);
  const created = unit.filter((f) => tests.get(f).onlyCreated).length;
  section(`Tests (${own.length} files)`, own.length ? [
    ...(unit.length ? [`- Unit and component (${unit.length}${created ? `, ${created} of them only check that it is created` : ''}): ${few(unit, 8)}`] : ['- Unit and component: none with this name']),
    e2e.length ? `- End-to-end (${e2e.length}): ${few(e2e, 8)}` : '- End-to-end: none with this name',
  ] : ['- None with this name.']);
  // "src/app/features/tenants" for everything below it
  const featureDirs = [...new Set(mine.map((f) => f.split('/').slice(0, -1)).map((dirs) => dirs.slice(0, dirs.findIndex((dir) => plain(dir) === key) + 1).join('/')).filter(Boolean))]
    .filter((dir) => !E2E_PATH.test(`${dir}/`)).sort(shallowFirst);
  const foldersOf = (paths) => [...new Set(paths.map((path) => featureDirs.find((dir) => inside(dir)(path)) ?? folder(path)))].sort(shallowFirst)
    .filter((dir, i, list) => !list.slice(0, i).some((other) => inside(other)(dir)));
  const near = elsewhere.filter((f) => isTest.has(f) && !tests.get(f).e2e);
  const run = [];
  if (unit.length) run.push(`- ${runTests(foldersOf(unit))}`);
  if (e2e.length) run.push(`- \`npx playwright test ${e2e.slice(0, 5).map(quote).join(' ')}\` (needs the app and its API running; check where they point)`);
  if (near.length) run.push(`- Tests elsewhere with this name: ${runTests(foldersOf(near))}`);
  const others = elsewhere.filter((f) => !isTest.has(f) && !STYLE.test(f) && !(/\.html$/i.test(f) && elsewhere.includes(f.replace(/\.html$/i, '.ts'))));
  section('Elsewhere with this name', others.length ? [`- ${others.length} file(s), ${near.length} test file(s): ${few(others.sort(shallowFirst), 8)}`] : []);
  section('Run its tests', run);
  const languages = files.filter((f) => LANGUAGE_FILE.test(f) && f.endsWith('.json'));
  const withCode = featureDirs.filter((dir) => mine.some((f) => inside(dir)(f) && CODE.test(f) && !isTest.has(f)));
  if (languages.length) section('Check its texts', withCode.slice(0, 3).map((dir) => `- \`node "<this skill's folder>/scripts/check-translations.mjs" . --in ${quote(dir)}\``));
  section('What these tests can\'t see', blindSpots(own));
  section('Worth checking', risks(mine));
}

/** Risky spots in some files, with a count and two examples. */
function risks(list) {
  const lines = [];
  const inUse = list.filter((f) => !isTest.has(f) && !NOT_SOURCE.test(f) && !E2E_PATH.test(f));
  const texts = new Map();
  const textOf = (f) => texts.get(f) ?? texts.set(f, read(f).replace(/<!--[\s\S]*?-->/g, '')).get(f);
  for (const [title, kind, pattern] of RISKS) {
    const hits = inUse.filter((f) => kind.test(f) && pattern.test(textOf(f)));
    if (hits.length) lines.push(`- ${title}: ${hits.length} file(s), such as ${few(hits, 2).replace(/, and \d+ more$/, '')}`);
  }
  if (files.some((f) => RIGHT_TO_LEFT.test(f.match(LANGUAGE_FILE)?.[4] ?? ''))) {
    const hits = inUse.filter((f) => (TEMPLATE.test(f) && LEFT_RIGHT_CLASS.test(textOf(f))) || (STYLE.test(f) && !/\.(vue|svelte)$/.test(f) && LEFT_RIGHT_STYLE.test(textOf(f))));
    if (hits.length) lines.push(`- Left and right written into the style, which may not turn around in Arabic: ${hits.length} file(s), such as ${few(hits, 2).replace(/, and \d+ more$/, '')}`);
  }
  return lines;
}

/** Everything about the whole project. */
function reportProject() {
  out.push(`# Front-end test scan: ${basename(root)}`);
  if (!stacks.size && nested.length) {
    section('This folder holds separate projects. Scan each one', nested.map((dir) => `- ${dir}`));
    return;
  }
  if (!stacks.size && files.some((f) => /\.(cs|java|kt|py|php|go|rb)$/i.test(f))) {
    out.push('', 'No front-end framework found. This looks like a back end, and this skill tests front ends.');
    return;
  }
  out.push('', 'Leads, not conclusions. "None seen" means this scan found no sign of it, not that it does not exist.');
  const languages = [...new Set(files.map((f) => f.match(LANGUAGE_FILE)?.[4]).filter(Boolean))].sort();
  section('Stack', [
    ...(stacks.size ? [...stacks].map(([label, where]) => `- ${label} (${where})`) : ['- Not recognised. Look at the files by hand.']),
    ...(angular ? [`- Test runner: ${angularRunner === 'karma' ? 'Karma, in a real Chrome' : 'Vitest'}`] : []),
    ...(languages.length ? [`- Languages: ${languages.join(', ')}${languages.some((l) => RIGHT_TO_LEFT.test(l)) ? ' (with right-to-left)' : ''}. check-translations.mjs compares them`] : []),
  ]);
  section('Separate projects inside this folder (scan each one)', nested.map((dir) => `- ${dir}`));
  const row = (f) => {
    const created = f.tests.filter((t) => tests.get(t).onlyCreated).length;
    return `| ${f.name} | ${f.sources.length} | ${f.tests.length || '-'} | ${created || '-'} | ${f.e2e.length || '-'} |`;
  };
  section(`Features (${features.length}), from folder names`, features.length ? [
    '| Feature | Source files | Test files | Of those, only "is created" | End-to-end files |', '|---|---|---|---|---|',
    ...features.slice(0, 45).map(row),
    ...(features.length > 45 ? [`And ${features.length - 45} smaller ones: ${few(features.slice(45).map((f) => f.name), 40)}`] : []),
  ] : []);
  section('Test types', [
    '| Type | Files | Signs |', '|---|---|---|',
    ...Object.entries(TYPES).map(([type, label]) => {
      const { count, signs } = found[type];
      return `| ${label} | ${count || '-'} | ${signs.size ? few([...signs], 6) : count ? 'by file name' : 'none seen'} |`;
    }),
  ]);
  section('What these tests can\'t see', blindSpots(testFiles));
  const commandLines = [...commands].map(([command, what]) => `- \`${command}\`: ${what}`);
  section('Commands found', commandLines.length > 30 ? [...commandLines.slice(0, 30), `- and ${commandLines.length - 30} more`] : commandLines);
  section('CI', ciFiles.length ? [`- Files: ${few(ciFiles, 8)}`, `- Run tests: ${ciWithTests.length ? few(ciWithTests, 8) : 'none seen'}`] : ['- No CI file seen.']);

  const guides = files.filter((f) => /^(AGENTS|CLAUDE|CONTRIBUTING|TESTING)\.md$/i.test(f) || /(^|\/)(testing|(e2e|tests?)\/README)\.md$/i.test(f)).sort(shallowFirst);
  const docs = (pattern) => files.filter((f) => /\.mdx?$/i.test(f) && pattern.test(basename(f)) && !guides.includes(f)).sort(shallowFirst);
  const rules = docs(/design[-_ ]?system|^ux|^ui[-_]|style[-_ ]?guide|requirements?|business[-_ ]?rules?|specifications?|srs|permissions?/i);
  const plans = docs(/(test|qa|uat)[-_ ]?(plan|cases?|guide|flows?|scenarios?|checklist|report)|testing-/i);
  const reportDirs = [...new Set(files.filter((f) => /(^|\/)test-?(reports?|runs?)\/[^/]+\.md$/i.test(f)).map(folder))];
  section('Read first', [
    ...(guides.length ? [`- Guides: ${few(guides, 8)}`] : []),
    ...(rules.length ? [`- Where design and business rules may be written (${rules.length}): ${few(rules, 8)}`] : []),
    ...(plans.length ? [`- Test plans and cases (${plans.length}): ${few(plans, 6)}`] : []),
    ...(reportDirs.length ? [`- Folders with earlier test reports: ${few(reportDirs, 4)}`] : []),
  ]);
  const targets = files.filter((f) => /^(playwright|cypress|wdio)[^/]*\.config\.[cm]?[jt]s$|^cypress\.(json|env\.json)$|^\.env(\..+)?$|^([\w-]+[-.])?environment[^/]*\.ts$|^proxy[^/]*\.conf\.(json|[cm]?js)$|^(vite|next|nuxt)\.config\.[cm]?[jt]s$/i.test(basename(f)) && !/\.(spec|test|model|types?|d)\.ts$/i.test(f)).sort(shallowFirst);
  section('Decides which API the app talks to (check before running anything that writes data)', targets.length ? [`- ${few(targets, 12)}`] : []);

  const worth = [];
  if (!testFiles.length) worth.push('- No test files seen.');
  if (!ciFiles.length) worth.push('- No CI file seen, so nothing runs the tests automatically here.');
  else if (!ciWithTests.length) worth.push(`- CI has ${ciFiles.length} file(s) and none of them calls a test command, so code with failing tests can still be deployed.`);
  if (!found.e2e.count) worth.push('- No end-to-end tests, so nothing checks a whole journey in a browser.');
  if (!found.a11y.signs.size) worth.push('- No accessibility check.');
  const empty = features.filter((f) => f.sources.length > 5 && f.tests.length === f.tests.filter((t) => tests.get(t).onlyCreated).length);
  if (testFiles.length && empty.length) worth.push(`- ${empty.length} feature(s) have no component test that checks what they do: ${few(empty.map((f) => f.name), 12)}.`);
  section('Worth checking', [...worth, ...risks(files)]);
  section('Could not read', unreadable.map((path) => `- ${path}`));
}
