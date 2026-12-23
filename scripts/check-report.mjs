#!/usr/bin/env node
/**
 * Checks a front-end test report against the real project:
 *  - every file and line it points to exists, quoted code matches the file, and every picture is there;
 *  - every confirmed problem has its explanation, the command that repeats it, and the output;
 *  - the count in the summary is right, no placeholder was left, and nothing looks like a secret.
 *
 * It can't tell whether a problem is real. It finds evidence that is missing or doesn't exist.
 * Read-only: it runs none of the commands in the report.
 *
 * Usage: node check-report.mjs <report.md> [project-folder]
 * Needs: Node 18 or later, no packages. Exit code 1 when something has to be checked again.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';

const [reportPath, projectPath = '.'] = process.argv.slice(2);
if (!reportPath || !existsSync(reportPath)) {
  console.error(reportPath ? `No such report: ${reportPath}` : 'Usage: node check-report.mjs <report.md> [project-folder]');
  process.exit(2);
}
const root = resolve(projectPath);

// Labels as written in references/report.md, in English and Arabic.
const LABELS = {
  seriousness: ['Seriousness', 'الخطورة'],
  'where it shows': ['Where it shows', 'أين تظهر'],
  'what happens': ['What happens', 'ماذا يحدث'],
  expected: ['Expected', 'المتوقع'],
  'where the rule is written': ['Where the rule is written', 'مصدر القاعدة'],
  cause: ['Cause', 'السبب'],
  repeated: ['Repeated', 'تكرر'],
  'suggested fix': ['Suggested fix', 'الإصلاح المقترح'],
};
const LEVELS = /critical|high|medium|low|حرجة|عالية|متوسطة|منخفضة/i;
const RANK = { critical: 4, حرجة: 4, high: 3, عالية: 3, medium: 2, متوسطة: 2, low: 1, منخفضة: 1 };
const CAUSE_UNKNOWN = /not known yet|غير معروف بعد/i;
const PROBLEM = /^(#{2,4})\s+(?:Problem|مشكلة)\s+([0-9٠-٩]+)\s*[:.]\s*(.*)$/i;
const COUNT_ROW = /^\|\s*\**\s*(?:Confirmed problems|المشاكل المؤكدة)\s*\**\s*\|\s*\**\s*([0-9٠-٩]+)/i;
const FILE = /^(.+?\.(?:html?|css|scss|sass|less|vue|svelte|astro|[cm]?jsx?|[cm]?tsx?|json|ya?ml|xlf|xml|md|mdx|txt|graphql|sh|ps1|cmd|http))(?::(\d+)(?:-(\d+))?)?$/i;
const ELLIPSIS = /^(?:\/\/|#|--|\/\*)?\s*(?:\.\.\.|…)\s*(?:\*\/)?$/;
const HTML_TAG = /^<\/?(?:div|span|code|br|hr|details|summary|sub|sup|b|i|em|strong|a|img|kbd|p|table|thead|tbody|tr|td|th|ul|ol|li)\b|^<!--|^<(?:https?:|mailto:)/i;
const SECRETS = [
  /\b(?:password|passwd|pwd|secret|client_secret|api[_-]?key|access[_-]?key|accountkey|sharedaccesskey|token)["']?\s*[=:]\s*["']?([^\s"';,|`]{6,})/i,
  /\bBearer\s+([A-Za-z0-9._~+/-]{20,})/,
  /\b(eyJ[\w-]{10,}\.[\w-]{10,})/,
  /\b((?:AKIA|ASIA)[0-9A-Z]{16})\b/,
  /\b(gh[pousr]_[A-Za-z0-9]{20,}|sk_(?:live|test)_[A-Za-z0-9]{10,}|xox[abp]-[\w-]{10,})/,
  /(-----BEGIN [A-Z ]*PRIVATE KEY-----)/,
];
const MASKED = /^[<{[$%*]|\*{3}|\.{3}|…|^x{3,}$|removed|redacted|hidden/i;

const toNumber = (text) => Number(text.replace(/[٠-٩]/g, (digit) => '٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
const squeeze = (text) => text.trim().replace(/\s+/g, ' ');
const short = (text) => (text.length > 70 ? `${text.slice(0, 67)}...` : text);

const faults = [];
const fault = (line, message) => faults.push({ line, message });

// ---------------------------------------------------------------------------
// Read the report: code blocks on one side, text on the other
// ---------------------------------------------------------------------------

const lines = readFileSync(reportPath, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/);
const blocks = [];
const prose = [];
let open = null;
lines.forEach((text, index) => {
  const fence = text.match(/^\s*(`{3,}|~{3,})(.*)$/);
  if (open) {
    if (fence && fence[1].startsWith(open.mark) && !fence[2].trim()) {
      blocks.push(open);
      open = null;
    } else open.body.push(text);
  } else if (fence) open = { mark: fence[1], info: fence[2].trim(), line: index + 1, body: [] };
  else prose.push({ line: index + 1, text });
});
if (open) fault(open.line, 'this code block is never closed');

for (const block of blocks) {
  const [, ...words] = block.info.split(/\s+/);
  const source = words.join(' ').match(FILE);
  if (words.includes('run')) block.kind = 'run';
  else if (words.includes('output')) block.kind = 'output';
  else if (source?.[2]) Object.assign(block, { kind: 'source', path: source[1], at: Number(source[2]) });
}

const headings = prose.filter(({ text }) => /^#{1,6}\s/.test(text)).map((h) => ({ ...h, level: h.text.match(/^#+/)[0].length }));
const problems = headings.filter(({ text }) => PROBLEM.test(text)).map((heading) => {
  const [, , number, title] = heading.text.match(PROBLEM);
  const end = headings.find((h) => h.line > heading.line && h.level <= heading.level)?.line ?? Infinity;
  const within = ({ line }) => line > heading.line && line < end;
  return { name: `Problem ${toNumber(number)}`, number: toNumber(number), title, line: heading.line, prose: prose.filter(within), blocks: blocks.filter(within) };
});

// ---------------------------------------------------------------------------
// Check it against the project
// ---------------------------------------------------------------------------

const fileCache = new Map();
/** The lines of a project file, or null when it doesn't exist. */
function projectFile(path) {
  const key = path.replace(/\\/g, '/').replace(/^\.\//, '');
  if (!fileCache.has(key)) {
    const full = resolve(root, key);
    fileCache.set(key, existsSync(full) && statSync(full).isFile() ? readFileSync(full, 'utf8').split(/\r?\n/) : null);
  }
  return fileCache.get(key);
}

let sameName;
/** Where a file with this name really is, to help correct a wrong path. */
function lookFor(name) {
  if (!sameName) {
    sameName = new Map();
    const pending = [''];
    while (pending.length) {
      const dir = pending.pop();
      let entries = [];
      try {
        entries = readdirSync(join(root, dir), { withFileTypes: true });
      } catch { /* no permission */ }
      for (const entry of entries) {
        const path = dir ? `${dir}/${entry.name}` : entry.name;
        if (entry.isDirectory()) {
          if (!/^(node_modules|bin|obj|dist|vendor|target|venv|__pycache__|\..*)$/i.test(entry.name)) pending.push(path);
        } else if (entry.isFile()) sameName.set(entry.name.toLowerCase(), [...(sameName.get(entry.name.toLowerCase()) ?? []), path]);
      }
    }
  }
  return sameName.get(name.toLowerCase()) ?? [];
}

let checked = 0;
/** Reports a file or line that isn't there. Returns the file's lines when it is. */
function checkReference(path, line, reportLine) {
  checked += 1;
  const content = projectFile(path);
  if (!content) {
    const found = lookFor(basename(path.replace(/\\/g, '/')));
    fault(reportLine, `${path} doesn't exist in the project${found.length ? `. There is ${found.slice(0, 3).join(', ')}` : ''}`);
    return null;
  }
  if (line && line > content.length) {
    fault(reportLine, `${path} has ${content.length} lines, so line ${line} doesn't exist`);
    return null;
  }
  return content;
}

/** Compares quoted code with the file, ignoring indentation and blank lines. A line with only "..." skips ahead. */
function checkQuote(block) {
  const content = checkReference(block.path, block.at, block.line);
  if (!content) return;
  const quoted = block.body.map(squeeze).filter(Boolean);
  if (!quoted.length) return fault(block.line, `the code block for ${block.path}:${block.at} is empty`);
  if (squeeze(content[block.at - 1]) !== quoted[0]) {
    const real = content.findIndex((text) => squeeze(text) === quoted[0]) + 1;
    return fault(block.line, real
      ? `the quoted code is at ${block.path}:${real}, not :${block.at}`
      : `this code isn't in ${block.path}: "${short(quoted[0])}"`);
  }
  let position = block.at - 1;
  let skipping = false;
  for (const expected of quoted.slice(1)) {
    if (ELLIPSIS.test(expected)) {
      skipping = true;
      continue;
    }
    position += 1;
    while (position < content.length && (!squeeze(content[position]) || (skipping && squeeze(content[position]) !== expected))) position += 1;
    if (squeeze(content[position] ?? '') !== expected) {
      return fault(block.line, `the quote doesn't match ${block.path} at "${short(expected)}"`);
    }
    skipping = false;
  }
}

blocks.filter((block) => block.kind === 'source').forEach(checkQuote);

for (const { line, text } of prose) {
  const codes = [...text.matchAll(/`([^`]+)`|<code[^>]*>([^<]+)<\/code>/g)].map((m) => (m[1] ?? m[2]).trim());
  for (const code of codes) {
    const reference = code.match(FILE);
    if (!reference || /^(\/|[a-z]+:\/\/)|[*{}<>|\s]\S*[/\\]|[*{}<>|]/i.test(code)) continue; // a route, a URL or a pattern
    if (/[/\\]/.test(reference[1]) || reference[2]) checkReference(reference[1], Number(reference[3] ?? reference[2] ?? 0), line);
  }
  for (const match of text.matchAll(/!\[[^\]]*\]\(<?([^)>]+)>?\)|<img\b[^>]*\bsrc="([^"]+)"/g)) {
    const picture = match[1] ?? match[2];
    checked += 1;
    if (!/^[a-z]+:/i.test(picture) && !existsSync(resolve(dirname(reportPath), decodeURI(picture)))) fault(line, `the picture ${picture} isn't there`);
  }
  const plain = text.replace(/`[^`]*`/g, '');
  for (const [tag] of plain.matchAll(/<[^<>\n]{1,120}>/g)) if (!HTML_TAG.test(tag)) fault(line, `a placeholder was left: ${short(tag)}`);
  if (/\b(TODO|TBD)\b/.test(plain)) fault(line, 'a TODO was left');
}

lines.forEach((text, index) => {
  for (const pattern of SECRETS) {
    const value = text.match(pattern)?.[1];
    if (value && !MASKED.test(value)) {
      fault(index + 1, 'this looks like a password, token or key. Take it out of the report');
      break;
    }
  }
});

// ---------------------------------------------------------------------------
// Check that every confirmed problem is complete
// ---------------------------------------------------------------------------

/** The text after a bold label, up to the next bold label. Undefined when the label isn't there. */
function valueOf(problem, names) {
  const text = problem.prose.map((p) => p.text).join('\n');
  const start = text.match(new RegExp(`\\*\\*[ \\t]*(?:${names.join('|')})[ \\t]*:?[ \\t]*\\*\\*[ \\t]*:?`, 'i'));
  if (!start) return undefined;
  const rest = text.slice(start.index + start[0].length);
  const next = rest.search(/\n\s*\*\*[^*\n]+\*\*/);
  return (next < 0 ? rest : rest.slice(0, next)).replace(/<\/?div[^>]*>/g, '').trim();
}

let before; // the problem above, and how serious it is
problems.forEach((problem, index) => {
  if (problem.number !== index + 1) fault(problem.line, `problems should be numbered 1, 2, 3; this one is ${problem.number}`);
  if (!problem.title.trim()) fault(problem.line, `${problem.name} has no title`);
  const values = Object.fromEntries(Object.entries(LABELS).map(([key, names]) => [key, valueOf(problem, names)]));
  for (const [key, names] of Object.entries(LABELS)) {
    if (!values[key]) fault(problem.line, `${problem.name} doesn't say: ${names.join(' / ')}`);
  }
  const rank = RANK[values.seriousness?.match(LEVELS)?.[0].toLowerCase()];
  if (values.seriousness && !rank) fault(problem.line, `${problem.name}: seriousness is critical, high, medium or low`);
  if (rank > before?.rank) fault(problem.line, `${problem.name} is more serious than ${before.name}, so it comes first`);
  before = { name: problem.name, rank };
  if (values.repeated && !(toNumber(values.repeated.match(/[0-9٠-٩]+/)?.[0] ?? '0') >= 2)) {
    fault(problem.line, `${problem.name} was seen fewer than two times, so it isn't confirmed`);
  }
  const has = (kind) => problem.blocks.some((block) => block.kind === kind && block.body.some((text) => text.trim()));
  if (!has('run')) fault(problem.line, `${problem.name} has no command or steps that repeat it (a "run" code block)`);
  if (!has('output')) fault(problem.line, `${problem.name} has no output that shows it (an "output" code block)`);
  if (!has('source') && !CAUSE_UNKNOWN.test(values.cause ?? '')) {
    fault(problem.line, `${problem.name} doesn't quote the code that causes it. If the cause isn't known yet, write that`);
  }
  // GitHub hides the first line of a code block, so the reader needs the file name in the text.
  const source = problem.blocks.find((block) => block.kind === 'source');
  if (source && values.cause && !values.cause.includes(basename(source.path))) {
    fault(problem.line, `${problem.name}: name the file and line in the text of ${LABELS.cause.join(' / ')} too (${source.path}:${source.at})`);
  }
});

const countRow = prose.map(({ line, text }) => ({ line, count: text.match(COUNT_ROW)?.[1] })).find(({ count }) => count);
if (!countRow) fault(1, 'the summary table has no "Confirmed problems / المشاكل المؤكدة" row');
else if (toNumber(countRow.count) !== problems.length) {
  fault(countRow.line, `the summary says ${toNumber(countRow.count)} confirmed problem(s), and the report describes ${problems.length}`);
}

// ---------------------------------------------------------------------------
// Result
// ---------------------------------------------------------------------------

console.log(`Report check: ${basename(reportPath)}`);
console.log(`Confirmed problems: ${problems.length}. Files, lines and pictures looked up: ${checked}.`);
if (faults.length) {
  console.log(`\n${faults.length} thing(s) to check again:`);
  faults.sort((a, b) => a.line - b.line).forEach(({ line, message }) => console.log(`- line ${line}: ${message}`));
  process.exit(1);
}
console.log('\nOK: the evidence in the report exists and is complete.');
const commands = problems.flatMap((p) => p.blocks.filter((b) => b.kind === 'run').map((b) => ({ name: p.name, body: b.body })));
if (commands.length) {
  console.log('This does not prove that the problems are real. Run these once more before you hand it over:');
  for (const { name, body } of commands) console.log(`\n${name}:\n${body.map((text) => `  ${text}`).join('\n')}`);
}
