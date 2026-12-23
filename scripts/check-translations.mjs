#!/usr/bin/env node
/**
 * Compares the language files of a front end with each other and with the code that uses them:
 *  - text keys the code uses and a language doesn't have;
 *  - placeholders the code never fills, so the user sees {name} on the screen;
 *  - texts written twice, left in another language, empty, or written straight into a template.
 *
 * It reads files and doesn't open pages, so check on the page that a user can get to a text before you call it a problem.
 * Works with JSON language files (ngx-translate, Transloco, i18next, vue-i18n and similar). Read-only.
 *
 * Usage: node check-translations.mjs [project-folder] [--in folder] [--all]
 *   --in   look only at the code in this folder, for one feature
 *   --all  list everything instead of the first 15 of each kind
 * Needs: Node 18 or later, no packages. Exit code 1 when a text is broken.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join, posix, resolve } from 'node:path';

const args = process.argv.slice(2);
const take = (flag) => {
  const at = args.indexOf(flag);
  return at < 0 ? undefined : args.splice(at, 2)[1];
};
const only = take('--in')?.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/$/, '');
const all = args.includes('--all');
const root = resolve(args.filter((a) => a !== '--all')[0] ?? '.');
if (!existsSync(root) || !statSync(root).isDirectory()) {
  console.error(`Not a folder: ${root}`);
  process.exit(2);
}

const SKIP_DIRS = /^(node_modules|dist|build|out|coverage|\..*)$/i;
const LANGUAGE_FILE = /(^|\/)(i18n|locales?|lang|languages?|translations?|messages|l10n)\/(.+\/)?([a-z]{2,3}(?:[-_][A-Za-z]{2,4})?)(\/[^/]+)?\.json$/;
const SCRIPTS = { ar: /\p{Script=Arabic}/u, fa: /\p{Script=Arabic}/u, ur: /\p{Script=Arabic}/u, he: /\p{Script=Hebrew}/u, hi: /\p{Script=Devanagari}/u, ml: /\p{Script=Malayalam}/u, zh: /\p{Script=Han}/u, ja: /\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}/u, ko: /\p{Script=Hangul}/u, ru: /\p{Script=Cyrillic}/u, el: /\p{Script=Greek}/u, th: /\p{Script=Thai}/u };
const ONE_FORM = /(^|[._-])(zero|one|two|few|singular)$|(One|Two|Singular)$/; // "one book" needs no number in it

const files = [];
(function walk(dir) {
  for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
    const path = dir ? `${dir}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.test(entry.name)) walk(path);
    } else if (entry.isFile()) files.push(path);
  }
})('');
const read = (path) => readFileSync(join(root, path), 'utf8').replace(/^\uFEFF/, '');
const show = (text) => `"${text.length > 80 ? `${text.slice(0, 77)}...` : text}"`;

// ---------------------------------------------------------------------------
// Language files: every text with its key and line
// ---------------------------------------------------------------------------

/** Reads JSON into "a.b.c" -> { text, line }. Of a key that is written twice the last one counts, as in JSON.parse. */
function readTexts(source, twice) {
  JSON.parse(source); // throws a clear message when the file is broken
  const texts = new Map();
  const add = (name, entry) => {
    const before = texts.get(name);
    if (before && before.text !== entry.text) twice(name, before, entry);
    texts.set(name, entry);
  };
  const stack = []; // { prefix, index } for arrays, { prefix } for objects
  let key;
  let line = 1;
  let last = 0;
  let expectKey = false;
  for (const token of source.matchAll(/"(?:[^"\\]|\\.)*"|[{}[\],:]|[^\s{}[\],:"]+/g)) {
    line += source.slice(last, token.index).split('\n').length - 1;
    last = token.index;
    const [text] = token;
    const top = stack.at(-1);
    if (text === '{' || text === '[') {
      const name = !top ? '' : top.index === undefined ? key : `${top.prefix}${top.index}`;
      stack.push({ prefix: name ? `${name}.` : '', index: text === '[' ? 0 : undefined });
      expectKey = text === '{';
    } else if (text === '}' || text === ']') stack.pop();
    else if (text === ',') {
      if (top.index !== undefined) top.index += 1;
      expectKey = top.index === undefined;
    } else if (text === ':') expectKey = false;
    else if (expectKey) key = `${top.prefix}${JSON.parse(text)}`;
    else add(top.index === undefined ? key : `${top.prefix}${top.index}`, { text: text[0] === '"' ? JSON.parse(text) : text, line });
  }
  return texts;
}

const languages = new Map(); // language -> Map(key -> { text, line, file })
const broken = [];
const writtenTwice = [];
for (const path of files) {
  const match = path.match(LANGUAGE_FILE);
  if (!match || /(^|\/)(e2e|tests?|mocks?|assets\/countries)\//.test(path)) continue;
  try {
    const texts = readTexts(read(path), (key, before, after) => writtenTwice.push(`\`${key}\` in ${path}: line ${before.line} says ${show(before.text)}, and line ${after.line} wins with ${show(after.text)}`));
    if (!languages.has(match[4])) languages.set(match[4], new Map());
    for (const [key, value] of texts) languages.get(match[4]).set(key, { ...value, file: path });
  } catch (error) {
    broken.push(`${path}: ${error.message.split('\n')[0].slice(0, 100)}`);
  }
}
const out = [`# Translation check: ${basename(root)}${only ? `, code in ${only}` : ''}`];
const finish = (code) => {
  console.log(out.join('\n'));
  process.exit(code);
};
if (broken.length) out.push('', '## Broken files', ...broken.map((line) => `- ${line}`));
if (languages.size < 2) {
  out.push('', languages.size ? `Only one language found: ${[...languages.keys()][0]}.` : 'No JSON language files found. If the texts are kept in code, compare the languages by hand or with a test.');
  finish(broken.length ? 1 : 0);
}
const largest = Math.max(...[...languages.values()].map((texts) => texts.size));
const complete = [...languages].filter(([, texts]) => texts.size > largest / 2).map(([language]) => language);
const everyKey = new Set(complete.flatMap((language) => [...languages.get(language).keys()]));
const groups = new Set(); // "a" and "a.b" for "a.b.c": the code may ask for a whole group
for (const key of everyKey) for (let dot = key.indexOf('.'); dot > 0; dot = key.indexOf('.', dot + 1)) groups.add(key.slice(0, dot));

// ---------------------------------------------------------------------------
// The code: which keys it asks for, and what it passes
// ---------------------------------------------------------------------------

/** The names in an object literal that starts at `at`, or undefined when they can't be known. */
function namesPassed(source, at) {
  let depth = 0;
  let quote = '';
  let start = at + 1;
  const parts = [];
  for (let i = at; i < source.length && i < at + 2000; i += 1) {
    const c = source[i];
    if (quote) {
      if (c === '\\') i += 1;
      else if (c === quote) quote = '';
    } else if (c === '"' || c === "'" || c === '`') quote = c;
    else if ('{[('.includes(c)) depth += 1;
    else if ('}])'.includes(c)) {
      depth -= 1;
      if (!depth) {
        parts.push(source.slice(start, i));
        if (parts.some((part) => /^\s*(\.\.\.|\[)/.test(part))) return undefined;
        return parts.map((part) => part.match(/^\s*["']?([\w$]+)/)?.[1]).filter(Boolean);
      }
    } else if (c === ',' && depth === 1) {
      parts.push(source.slice(start, i));
      start = i + 1;
    }
  }
  return undefined;
}

/**
 * What a component's own t() puts in front of the key: t('title') may ask for 'orders.list.title'.
 * Undefined when this file has no t() of its own, or when it can't be understood.
 */
function ownPrefix(source) {
  const hook = source.match(/useTranslations\(\s*['"]([\w.-]+)['"]|keyPrefix\s*:\s*['"]([\w.-]+)['"]/);
  if (hook) return `${hook[1] ?? hook[2]}.`;
  if (/\{[^}]*\bt\b[^}]*\}\s*=\s*use(Translation|I18n)\(|\bt\s*=\s*useTranslations\(\)/.test(source)) return '';
  if (/\bt\s*=\s*[\w.()]*\.t(\.bind\([^)]*\))?\s*;/.test(source)) return '';
  const own = source.match(/(?:^|[\s;{])t\s*(?:=\s*\(?\s*(\w+)[^)=]*\)?\s*(?::[^=]{1,60})?=>|(?:<[^>]*>)?\(\s*(\w+)[^)]*\)\s*(?::[^{]{1,60})?\{)([\s\S]{0,300})/);
  const call = own?.[3].match(/\.(?:t|instant|translate|get)\(\s*(?:`([^`$]*)\$\{\s*\w+\s*\}`|(['"])([^'"]*)\2\s*\+\s*\w+\s*[,)]|(\w+)\s*[,)])/);
  if (!call || (call[4] && call[4] !== (own[1] ?? own[2]))) return undefined; // the key is changed first
  return call[1] ?? call[3] ?? '';
}

const KEY = `((?:(?!\\1)[^\\\\\\n\${]){1,160})`;
const PIPE = new RegExp(`(?<![+\\w$}\\])]\\s*)(['"])${KEY}\\1\\s*\\|\\s*(?:translate|transloco)\\b\\s*(:\\s*\\{)?(:)?`, 'g');
const METHOD = new RegExp(`\\b(?:this\\s*\\.\\s*)?\\w*(?:i18n|I18n|[tT]ransl\\w*)(?:\\(\\))?\\s*\\.\\s*(?:t|instant|get|stream|translate|selectTranslate)\\(\\s*(['"\`])${KEY}\\1\\s*(\\)|,\\s*\\{|,)`, 'g');
const OWN = new RegExp(`(?:\\bthis\\s*\\.\\s*|(?<![\\w.$]))\\$?t\\(\\s*(['"\`])${KEY}\\1\\s*(\\)|,\\s*\\{|,)`, 'g');

/** Where a template puts the text: on the page as it is, or into an input of another component, which may fill it. */
function placeOf(before) {
  if (before.lastIndexOf('{{') > before.lastIndexOf('}}')) return 'shown as it is';
  const input = before.match(/\[([\w.-]+)\]="[^"]*$/)?.[1];
  return input ? `given to [${input}]` : '';
}

const used = new Map(); // key -> [{ where, passed, place }]
const code = files.filter((f) => /\.(ts|tsx|js|jsx|html|vue|svelte)$/.test(f) && !/\.(spec|test|cy|stories|d)\.\w+$|(^|\/)(e2e|tests?|__tests__|mocks?|cypress|playwright)\/|^(docs?|scripts|tools|deploy|public)\//.test(f) && (!only || f.startsWith(`${only}/`) || f === only));
for (const path of code) {
  const source = read(path);
  const add = (match, passed, prefix = '') => {
    const key = prefix + match[2];
    if (!/^\S+$/.test(key) && !everyKey.has(key)) return; // a sentence, not a key
    if (!used.has(key)) used.set(key, []);
    const place = /\.(html|vue|svelte)$/.test(path) || /\btemplate\s*:\s*`/.test(source) ? placeOf(source.slice(Math.max(0, match.index - 300), match.index)) : '';
    used.get(key).push({ where: `${path}:${source.slice(0, match.index).split('\n').length}`, passed, place });
  };
  for (const match of source.matchAll(PIPE)) {
    add(match, match[3] ? namesPassed(source, match.index + match[0].lastIndexOf('{')) : match[4] ? undefined : []);
  }
  const passedBy = (match) => (match[3] === ')' ? [] : match[3] === ',' ? undefined : namesPassed(source, match.index + match[0].lastIndexOf('{')));
  for (const match of source.matchAll(METHOD)) add(match, passedBy(match));
  // A bare t() in a template is a method of its component, which sits in the file next to it.
  const component = path.endsWith('.html') ? path.replace(/\.html$/, '.ts') : path;
  const prefix = component === path ? ownPrefix(source) : files.includes(component) ? ownPrefix(read(component)) : undefined;
  if (prefix !== undefined) for (const match of source.matchAll(OWN)) add(match, passedBy(match), prefix);
}

/** Names that have to be filled in a text: {name}, {{ name }} and {name, plural, ...}. */
function placeholders(text) {
  if (/\{\s*\w+\s*,\s*(plural|select|selectordinal|number|date)/.test(text)) return [...text.matchAll(/\{\s*(\w+)\s*,/g)].map((m) => m[1]);
  return [...text.matchAll(/\{\{\s*([\w.]+)\s*\}\}|\{\s*([\w.]+)\s*\}/g)].map((m) => (m[1] ?? m[2]).split('.')[0]);
}

/** Words written straight into a template, where no language file can change them. */
function writtenIn(path) {
  const source = read(path);
  // Keep the length of what is taken out, so that line numbers stay right
  const blank = (text) => text.replace(/[^\n]/g, ' ');
  let html = source;
  if (!/\.(html|vue|svelte)$/.test(path)) {
    html = '';
    for (const match of source.matchAll(/\btemplate\s*:\s*`([\s\S]*?)`/g)) html += blank(source.slice(html.length, match.index + match[0].length - match[1].length - 1)) + match[1];
  }
  html = html.replace(/<!--[\s\S]*?-->/g, blank).replace(/<(script|style|code|pre|svg)\b[\s\S]*?<\/\1>/gi, blank).replace(/\{\{[\s\S]*?\}\}/g, blank);
  const words = (text) => /[\u0600-\u06ff]{3,}/.test(text) || (/[A-Za-z]{3,}/.test(text.replace(/&#?\w+;/g, '')) && !/^[A-Z\d\s/&().:-]+$|^\S*[@/_\d]\S*$|^\w+(-\w+)+$|https?:|&&|\|\||===|\(\)/.test(text));
  return [...html.matchAll(/>([^<>{}@]*)(?=<)|\s(?:placeholder|title|aria-label|alt|label)="([^"{}]+)"/g)]
    .map((m) => ({ raw: m[1] ?? m[2], start: m.index + m[0].indexOf(m[1] ?? m[2]) }))
    .map(({ raw, start }) => ({ text: raw.replace(/\s+/g, ' ').trim(), line: html.slice(0, start + raw.search(/\S|$/)).split('\n').length }))
    .filter(({ text }) => words(text))
    .map(({ text, line }) => `${show(text)} at ${path}:${line}`);
}

// ---------------------------------------------------------------------------
// Compare
// ---------------------------------------------------------------------------

const wrong = [];
const look = [];
const limit = all ? Infinity : 15;
const list = (title, rows) => rows.length && [`### ${title} (${rows.length})`, ...rows.slice(0, limit).map((row) => `- ${row}`), ...(rows.length > limit ? [`- and ${rows.length - limit} more (--all lists them)`] : []), ''];
const where = (uses) => uses[0].where + (uses.length > 1 ? ` and ${uses.length - 1} more place(s)` : '');

wrong.push(list('Keys that no language has', [...used].filter(([key]) => !everyKey.has(key) && !groups.has(key) && !/[.:_-]$/.test(key) && (key.includes('.') || [...everyKey].some((k) => !k.includes('.')))).map(([key, uses]) => `\`${key}\` at ${where(uses)}`)));
for (const language of complete) {
  const texts = languages.get(language);
  wrong.push(list(`Used in the code, missing in ${language}`, [...used].filter(([key]) => everyKey.has(key) && !texts.has(key)).map(([key, uses]) => `\`${key}\` at ${where(uses)}`)));
}
const ABOUT_ITSELF = /hint|help|placeholder|example|pattern|format|syntax|variables?|tokens?/i; // "Use {name} for the name"
const unfilled = [];
const nothingPassed = [];
const judged = new Set(); // keys whose placeholders were compared with what the code passes
for (const [key, uses] of used) {
  if (uses.every(({ passed }) => passed?.length)) judged.add(key);
  for (const { where: at, passed, place } of uses) {
    if (!passed) continue;
    const left = complete.map((language) => {
      const entry = languages.get(language).get(key);
      const names = entry && placeholders(entry.text).filter((name) => !passed.includes(name));
      return names?.length ? `${language} shows {${names.join('}, {')}}: ${show(entry.text)} (${entry.file}:${entry.line})` : undefined;
    }).filter(Boolean);
    if (!left.length) continue;
    judged.add(key);
    if (passed.length) unfilled.push(`\`${key}\` at ${at}, which passes ${passed.join(', ')}. ${left.join('; ')}`);
    else if (/^shown|attr\.(?!placeholder)/.test(place) && !ABOUT_ITSELF.test(key)) unfilled.push(`\`${key}\` at ${at}, which passes nothing. ${left.join('; ')}`);
    else nothingPassed.push(`\`${key}\` at ${at}${place ? `, ${place}` : ''}. ${left.join('; ')}`);
    break;
  }
}
wrong.push(list('Placeholders the code never fills', unfilled));

look.push(list('Texts with a placeholder, and the code passes nothing (wrong if nothing fills it later, fine if the text is about the placeholder)', nothingPassed));
if (!only) look.push(list('The same key twice in one file, with different texts', writtenTwice));
if (!only) {
  const [base] = [...languages].sort((a, b) => b[1].size - a[1].size)[0];
  for (const language of complete) {
    const texts = languages.get(language);
    look.push(list(`Missing in ${language}, and not found in the code by the full name`, [...everyKey].filter((key) => !texts.has(key) && !used.has(key)).map((key) => `\`${key}\``)));
    if (language === base) continue;
    look.push(list(`Placeholders that differ between ${base} and ${language}`, [...texts].filter(([key, { text }]) => {
      const other = languages.get(base).get(key);
      if (!other || judged.has(key)) return false;
      const [a, b] = [placeholders(other.text), placeholders(text)];
      const [lost, added] = [a.filter((name) => !b.includes(name)), b.filter((name) => !a.includes(name))];
      return (lost.length && added.length) || ((lost.length || added.length) && !ONE_FORM.test(key));
    }).map(([key, { text }]) => `\`${key}\`: ${show(languages.get(base).get(key).text)} / ${show(text)}`)));
  }
}
for (const language of complete) {
  const script = SCRIPTS[language.slice(0, 2)];
  if (!script) continue;
  const rows = [...languages.get(language)].filter(([key, { text }]) => (!only || used.has(key)) && !script.test(text) && /[A-Za-z]{4,}/.test(placeholders(text).length ? text.replace(/\{\{?[^}]*\}?\}/g, '') : text) && !/^\S*[/@_\d#.:]\S*$|^[A-Z][A-Z\d &-]*$|https?:/.test(text) && (used.has(key) || used.size === 0));
  look.push(list(`Used texts in ${language} with no ${language} letters (names and codes are fine)`, rows.map(([key, { text, file, line }]) => `\`${key}\`: ${show(text)} (${file}:${line})`)));
}
look.push(list('Texts written in the templates, so they stay the same in every language (names are fine)', used.size ? code.flatMap(writtenIn) : []));
look.push(list('Empty texts', [...languages].flatMap(([language, texts]) => [...texts].filter(([key, { text }]) => text === '' && (!only || used.has(key))).map(([key]) => `${language} \`${key}\``))));

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

const fallback = code.concat(only ? files.filter((f) => /app\.config\.ts$|main\.ts$|i18n[^/]*\.(ts|js)$/.test(f)) : []).map((f) => read(f).match(/(?:setDefaultLang|setFallbackLang)\(\s*['"](\w[\w-]*)|(?:defaultLanguage|fallbackLang|fallbackLng|fallbackLocale)\s*:\s*['"](\w[\w-]*)/)).find(Boolean);
out.push('', ...[...languages].sort((a, b) => b[1].size - a[1].size).map(([language, texts]) => {
  const missing = [...everyKey].filter((key) => !texts.has(key)).length;
  return `- ${language}: ${texts.size} texts${missing ? `, ${missing} missing (${Math.round((missing / everyKey.size) * 100)}%)` : ''}${complete.includes(language) ? '' : '. Mostly untranslated, so it is left out of the lists below'}`;
}));
if (fallback) out.push(`- When a text is missing, the app falls back to: ${fallback[1] ?? fallback[2]}`);
out.push(`- Keys written in full in the code: ${used.size}, in ${code.length} files. Keys that the code builds from parts are not checked.`);
const [bad, maybe] = [wrong, look].map((group) => group.filter(Boolean).flat());
if (bad.length) out.push('', '## Broken texts', '', 'Wrong wherever they appear. Check on the page that a user can get there: some belong to a state that never shows.', '', ...bad.slice(0, -1));
if (maybe.length) out.push('', '## Worth a look', '', ...maybe.slice(0, -1));
if (!bad.length) out.push('', 'No broken text found in the keys the code uses.');
finish(bad.length || broken.length ? 1 : 0);
