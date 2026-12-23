---
name: frontend-testing
description: >-
  Test the front end of any project (pages, components, forms, routes, translation and right-to-left, screen sizes,
  accessibility) and write a Markdown report of the problems found, each one reproduced and traced to its cause before it
  is reported. Finds the existing tests, picks the types a change needs (component, page with a made-up server,
  end-to-end, visual, RTL, accessibility, performance, smoke), runs or writes them, and opens the pages in a real browser.
  Use whenever the user wants a page, screen, component, form or front-end feature tested, or checked before a merge or
  deploy, asks for front-end tests to be written or fixed, or asks what in the front end is broken or not tested. Also for
  Arabic requests such as "اختبر الفرونت", "اختبر الصفحة دي", "شوف مشاكل الشاشة دي", "راجع الترجمة والـ RTL". Not for APIs,
  databases or server code.
---

# Front-end testing

The user wants to know what is broken in what people see and use, and to be able to trust the answer. So a run ends with a
Markdown report, and nothing is called a problem in it until it has been reproduced. One false problem costs someone an
hour, and after that nobody believes the next report.

This covers everything that runs in the browser: pages, components, forms, routes, texts in every language, layout,
accessibility and speed. The server is not tested here. When a page is wrong because the server's answer is wrong, the
report says so under its own heading.

Write in the user's language. Many readers don't know testing terms, so the first time you name a test type, say what it
answers ("component test: does this part of the screen work in all its states?"). The wording for every type, in English
and Arabic, is in [references/test-types.md](references/test-types.md).

## Rules for every task

**1. Report only what ran.** Take the counts from the command's output. "Not run, because there is no browser here" is a
useful answer. A guess is not: someone will deploy on it.

**2. Know which server the app talks to before you open it.** A front end on localhost often talks to a shared API, so a
click on "Delete" there deletes for everyone. Find the API's address first (environment file, proxy config, env variable),
and what is behind it.

| The app talks to | What may run |
|---|---|
| Made-up answers (component tests, pages with a made-up server) | Everything |
| A local API with its own database | Everything |
| A shared API (dev, staging) | Opening and reading pages. Anything that creates or changes data needs the user's yes first |
| Production | Opening pages, and only when the user asked for production |
| Not known | Made-up answers only |

**3. A failing test is information.** Don't skip, delete or loosen a test to get a green result, and don't accept a new
screenshot to silence one; that hides the problem from everyone else. Change product code only if the user asked for a fix.

**4. Fit the project.** Use its framework, folders, names and helpers, and follow its own rules (CLAUDE.md, AGENTS.md,
testing docs) where they differ from this skill. Ask before adding a dependency, a config file or a CI step.

**5. Leave only the report, its pictures and the tests you wrote.** Remove temporary files, saved sign-ins and test data you
created, and stop only what you started. When you change product code for a moment to prove something, undo your own edit
and check that `git diff` shows the same as before. Never undo with `git checkout`, `git restore` or `git stash`: the file
may hold work the user hasn't committed. Commit or push only when asked.

## Start here

1. **Read the project's own notes**: `TESTING.md` first if there is one, then CLAUDE.md, AGENTS.md and the README. A
   command written there beats anything guessed.
2. **Scan it**, from the project root:

   ```bash
   node "<this skill's folder>/scripts/scan.mjs" .
   ```

   It only reads files. It lists the stack, the features, the tests by type, what those tests can't see, the commands,
   whether CI runs them, the design and test docs, the files that decide which API the app talks to, and risky spots in the
   code. Its findings are leads: open the file before telling the user that something is wrong or missing. Without Node,
   look for the same things by hand.
3. **Decide the scope**: one feature, the whole project, or a change (next section).
4. **Pick the task:**

| The user wants | Do |
|---|---|
| Something tested, or its problems found | [Choose the tests](#choose-the-tests), run them, [look at the pages](#look-at-the-pages), and write what is missing |
| To know what isn't tested | [Map the coverage](#map-the-coverage) |
| Tests written for a feature or a bug | [Write tests](#write-tests) |
| Translation or Arabic layout checked | [Check the texts](#check-the-texts), then [look at the pages](#look-at-the-pages) in each language |
| To know if the problems of an earlier report are fixed | Run each problem's command from that report again, and write a new report: fixed, or still there |
| To know if it can be deployed or released | [Check a release](#check-a-release) |
| Test cases for a person to follow, or a bug report | [references/manual-testing.md](references/manual-testing.md) |
| Tests set up, or run in CI | [references/setup-and-ci.md](references/setup-and-ci.md) |
| An explanation, or "which type do I need?" | Answer from [references/test-types.md](references/test-types.md). Nothing runs, so there is no report file |

Whenever tests ran or pages were opened, finish with [Confirm every problem](#confirm-every-problem) and
[Write the report](#write-the-report).

## Decide the scope

| Scope | The user says | Report name |
|---|---|---|
| One feature | A feature, page, form or component: "the orders page", "اختبر الشهادات" | `<date>-<feature>.md` |
| The whole project | "the whole project", "everything", "المشروع كله" | `<date>-project.md` |
| A change | "this change", "before I merge", "التعديل ده" | `<date>-<topic>.md` |

If only the skill's name was typed, ask which of the three, in one question, with real choices: the files changed now, and
the main features from the scan. If nobody can answer, test the change if there is one, otherwise run the whole project's
existing tests. Say in the report which one it was.

**One feature**

1. Find the name the code uses. The scan lists the features. If the user wrote it in Arabic or in other words, match it to
   that list, and ask only when two fit.
2. Scan the feature: `node "<this skill's folder>/scripts/scan.mjs" . --feature <name>`. It lists its files by kind, its
   tests, and the commands for its tests and texts. Names don't catch everything, so follow the imports.
3. Find its addresses. Follow the routes from the app's main routes file down to the feature, and note for each page its
   address and who may open it.
4. Tell the user in one line what you count as this feature.
5. Run its tests, check its texts, then open each of its pages. Then try the cases in [Write tests](#write-tests) on its
   forms, states and rules.

**The whole project**

1. Build it, run all the existing tests once, and check the texts of the whole project.
2. Put the features in order of risk: used every day, money, exams or anything that can't be done twice, personal data,
   many recent changes, few or no tests.
3. Take them one at a time, the riskiest first, each like a single feature. Add confirmed problems to the report as you go,
   so that stopping halfway loses nothing.
4. A large project doesn't fit in one run. Say which features you take this time. The report lists every feature with what
   was done for it, so that the next run can start from the last `<date>-project.md` and take the ones it didn't reach.
   Never write that the project was tested when only some of it was.

## Choose the tests

For a change, look at the actual diff and at what uses it: a shared component shows up on every page. For a feature or the
whole project, look for the things in the first column in its code.

| What changed, or what the code has | Run | Add if missing |
|---|---|---|
| A calculation, a date, a formatter | Unit | Empty, zero, the limit, month end, a user in another time zone |
| A component | Component | Loading, empty, error, full, one very long text |
| A form | Component | Empty, wrong format, the limit, a server error that keeps what was typed, a double click that sends once |
| A page that loads data | Page with a made-up server | None, one, many; slow; 401, 403, 404, 500; offline; two answers in the wrong order |
| A list with filter, sort or paging | Component, page | The request that is really sent, going back keeps the filter, deleting the last row of a page |
| A route, a guard, a role | Routes and permissions | The link opened while signed out, each role, refresh, back |
| Texts, a new language, dates and numbers | Languages and RTL | The texts, then the page in each language |
| Styles, a theme, a shared component | Visual, screen sizes | Before and after, on a phone, a tablet and a computer |
| An API client or a data model | Contract | Names, enum values, dates and empty values against the server's OpenAPI document |
| A live connection, a timer, a background refresh | Component with a fake clock, page with the connection down | It waits between tries, and stops when the user leaves |
| Something users do every day from start to end | End-to-end | The one or two journeys that would stop the work |
| Dependencies or build settings | Production build, smoke, bundle size | |
| Comments or docs only | Nothing | Nothing |

Spend effort by risk: how bad is it if this breaks, and how likely is it? Payments, exams, sign-in and anything that sends
or deletes deserve several layers.

| Moment | Run | Aim for |
|---|---|---|
| After each edit | Types, lint and the tests next to the change | Seconds to a few minutes |
| Before a merge | Build, all component tests, texts, the main journeys | About 10 minutes |
| After a deploy | Smoke on the deployed app | Under 5 minutes |
| Before a release | All journeys, every language and screen size, accessibility, other browsers, speed | As long as it needs |

## Run them

- Go from small to large: types and lint, the tests next to the change, then the wider suite, then the pages, then
  end-to-end. Commands for each stack, including how to run a single test, are in
  [references/stacks.md](references/stacks.md).
- If the code or the test suite doesn't build, no test has run, however many there are. Report that first. In Angular, one
  test file with a type error stops all of them; the stack notes say how to see the rest.
- **Know what the tests can't see.** The scan lists it. A test that only checks "should create" proves nothing about
  behaviour, and tests that run without a real screen can't see overlap, overflow or a broken Arabic layout. A green suite
  says nothing about those parts, so look at the pages.
- When a test fails, check whether it failed before the change too. Do that in a clone in a temporary folder, so the
  user's work stays untouched.
- When a failure looks random, run that test alone a few times. If it passes and fails without any change, it is flaky.
  A retry that passes is not a pass.
- When this environment can't run something (no browser, missing packages, memory, sign-in), say so and give the user the
  exact command for their machine, and what a good result looks like.

## Check the texts

When the project has language files:

```bash
node "<this skill's folder>/scripts/check-translations.mjs" . --in src/app/orders
```

It lists broken texts (a key no language has, a missing translation, a `{name}` the code never fills), each with its file
and line, and texts worth a look, such as words written straight into a template. Leave out `--in` for the whole project.

It reads files, so its findings are leads too. Check that a user can get to the text: some belong to a state that never
shows. A key the code builds from parts can't be checked this way, so look at those on the page.

## Look at the pages

A page can pass every test and still be unreadable. Start the app with the project's own command, then:

```bash
node "<this skill's folder>/scripts/check-pages.mjs" http://localhost:4200/orders --lang ar --local "lang=ar"
```

It opens the page in a real browser on a computer and a phone size, takes a picture of each, and lists what it can judge by
itself: `undefined` or raw keys on the screen, a page wider than the screen, the wrong direction, failed or repeated
requests, console errors, accessibility. It clicks only what you tell it to, and it stops requests that could change data.
If Playwright is missing, it says how to install it outside the project.

- **Look at every picture.** The script can't tell that two things overlap or that a total sits in the wrong column.
- **Every state.** Decide what the server answers, one part at a time, and see what the user is told:
  `--answer "app/orders=500"`, `=offline`, `=slow`, `=404`, `={"items":[]}`. The most common front-end lie is a failed
  request that looks like an empty list once the error message has faded away.
- **Everything around the page.** Make the side services fail and hang too (notifications, chat, analytics). The page has to
  open without them, and may not flood them with requests.
- **Every language and size** the project supports. Texts, direction and width break separately.
- **Signing in:** `--sign-in` opens a window where the user signs in themselves. Never ask for a password. Without a server,
  put a made-up session in `--local` and make up the answers.

How to find an app's address, language and session, and what to look for in the pictures (states, right-to-left, sizes,
forms, keyboard), is in [references/looking-at-pages.md](references/looking-at-pages.md). Read it before you open the first
page. For more than two or three clicks, write an end-to-end test with the project's own tool.

## Confirm every problem

A failing test, a line from a script, and a screen that looks wrong are only suspicions. Take each one through these checks
in order, and stop at the first that fails. [references/false-alarms.md](references/false-alarms.md) lists what usually
turns out not to be a bug; read it before you confirm anything.

| Check | How | If it fails |
|---|---|---|
| It happens | Reproduce it with a test, a script or steps, from a freshly opened page, at least twice | Seen once and never again: a question, with what you saw |
| The rule is real | Find where the expected behaviour is written: a requirement, the design, the project's docs, the same thing on other pages, an accessibility rule (WCAG), the user's own words | Nobody wrote it down: a question for the team |
| The test is right | Read its set-up: made-up data, replaced templates, fake clock, screen size. An outdated mock or a wrong assertion is the test's fault | "Failed, but not a product problem" |
| The environment is right | The current code is built, the API is running, the user has the role, no old cache | "Failed, but not a product problem" |
| It is the front end's fault | Look at the request and the answer. The wrong thing asked for, or the right answer shown wrong, is the front end's. The right question with a wrong answer is the server's | "Problems that come from the back end" |
| A real user can get there | Reach it from the page itself, with a role that may open it, and with data the server can really send | Leave it out |
| The cause is known | Open the file and read the line now. If you can, change it for a moment, see the problem disappear, and restore it | Still a problem, but write that the cause isn't known yet |

- Reading the code shows where to look. It confirms nothing by itself.
- Several failures with one cause are one problem. A broken shared component is one problem on ten pages, not ten.
- Rate a problem by what happens to users. Taste, code style and "could be better" don't belong in the report.
- If nothing is left, write "no confirmed problems". That is a good result. Don't fill the report to look thorough.

## Write tests

1. Read two or three nearby tests and follow their style.
2. List the cases before the code: the normal one; loading, empty and error; the edges (zero, one, the limit, a very long
   text); wrong input; a double click; leaving halfway; another role; another language; a slow answer that arrives after a
   newer one. Keep the ones that could really go wrong here.
3. Test what the user sees and does, not how the component does it. Find elements by role, label or text. If a refactor
   that changes nothing on the screen would break the test, it tests the wrong thing.
4. Fake the network, not the code under test. Wait for something to appear, never for a number of seconds.
5. Name each test after the rule, so a failure explains itself: `shows an error, not an empty list, when loading fails`.
6. For a bug, write the test first and see it fail for the bug's own reason. If the user asked for the fix, make it and see
   the test pass.
7. Show that every new test can fail: break the rule for a moment, watch the test go red, and restore the code (rule 5).
8. Don't chase a coverage number. An untested payment form matters; an untested icon does not.

New tests stay in the project, uncommitted, and the report lists them. A test that shows a confirmed problem stays red
until the problem is fixed. Say so, so it surprises nobody.

## Map the coverage

Start from the scan, then open enough files to answer these for each important feature: is its main task tested, is a failed
request tested, does anything check it in a real browser, and in Arabic? Count test files that only check "should create" as
not tested. Search for tests that are switched off or that switch the others off (`.skip(`, `.only(`, `fit(`, `fdescribe(`,
`xit(`, `test.fixme(`, `test.fail(`).

Give at most five gaps, ordered by risk, each with the file or feature, what could go wrong for a real user, and the
smallest test that would catch it. A gap is not a problem: it goes under "Not tested".

## Check a release

Run or collect: the production build, all component tests, the texts, the main journeys in a browser, the main pages in each
language and size, accessibility, and the bundle size against the last release. List the open problems and the way back if
the deploy goes wrong.

End with one of three: **ready**, **not ready** (with what blocks it), or **can't tell yet** (with what is missing). The
decision to deploy is the user's.

## Write the report

Every run ends with a Markdown file, also when everything passed.

1. **Where:** the folder where the project already keeps test reports, or `test-reports/` at its root. Name it by date and
   topic, such as `2026-12-23-orders.md`. Never overwrite an older report.
2. **What:** follow the template in [references/report.md](references/report.md). Someone who didn't see the run should
   understand each problem: where it shows, what happens, what should happen and where that is written, the cause, how to
   repeat it, and a suggested fix.
3. **Pictures:** copy only the ones that show a problem into a folder with the report's name, next to it. No names, e-mails
   or other personal data in them: take the picture again with made-up answers if a real one shows any.
4. **Check it:**

   ```bash
   node "<this skill's folder>/scripts/check-report.mjs" test-reports/2026-12-23-orders.md .
   ```

   It opens every file, line and picture the report points to, compares the quoted code with the real code, and looks for
   missing evidence. When it finds something, go back and check the problem itself; don't just reword the report.
5. **Repeat each problem once more** as the last step. The checker lists the commands. A problem that doesn't show up any
   more leaves the confirmed list.
6. **In the chat**, give only the result in a sentence, one line for each confirmed problem, what wasn't tested, and where
   the file is.

Keep passwords, tokens and personal data out of the report, also in pasted output.

## Save what you learned

If the project has no `TESTING.md` and you had to work out its commands, addresses, sign-in or traps, offer to save them
there so the next person doesn't start from zero. The template is in
[references/project-profile.md](references/project-profile.md). If the file exists and something in it is out of date,
offer the correction.
