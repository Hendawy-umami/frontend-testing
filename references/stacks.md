# Commands and traps by stack

The project's own scripts and notes come first: `npm run test:ci` in its `package.json` beats the generic command here.
When a tool's version doesn't accept a flag, its `--help` is the authority.

- [Commands](#commands)
- [Traps](#traps): [any stack](#any-stack) · [Angular](#angular) · [React and Vue](#react-and-vue) ·
  [Next.js and Nuxt](#nextjs-and-nuxt) · [Playwright](#playwright) · [Cypress](#cypress)
- [Making up the server's answers in a test](#making-up-the-servers-answers-in-a-test)
- [Size, speed and packages](#size-speed-and-packages)

## Commands

| Stack | All tests | One file or folder | One test |
|---|---|---|---|
| Angular (Vitest) | `npx ng test --no-watch` | `npx ng test --no-watch --include "src/app/orders/**/*.spec.ts"` | add `--filter "refund"` |
| Angular (Karma) | `npx ng test --watch=false --browsers=ChromeHeadless` | add `--include="src/app/orders/**/*.spec.ts"` | `fit(...)` for a moment, then undo it |
| Vitest (React, Vue, Svelte) | `npx vitest run` | `npx vitest run src/orders` | add `-t "keeps zero"` |
| Jest | `npx jest` | `npx jest src/orders` | add `-t "keeps zero"` |
| Playwright | `npx playwright test` | `npx playwright test e2e/orders.spec.ts` | add `-g "wrong password"` |
| Cypress | `npx cypress run` | `npx cypress run --spec "cypress/e2e/orders.cy.ts"` | `it.only(...)` for a moment, then undo it |

| Before the tests | Command |
|---|---|
| Types | Angular: the build checks them, templates too. Others: `npx tsc --noEmit`, Vue: `npx vue-tsc --noEmit` |
| Lint | `npm run lint`, if the project has it |
| Start the app | Angular: `npx ng serve`. Vite, Next.js, Nuxt: `npm run dev` |
| Production build | `npm run build` |

Tests touched by a change: `npx vitest related --run src/price.ts`, `npx jest --findRelatedTests src/price.ts`,
`npx playwright test --only-changed`. Failed tests only: `npx playwright test --last-failed`. One feature: the scan with
`--feature` prints the command.

## Traps

### Any stack

- **The suite doesn't build.** Then no test ran, however many test files there are. That is the headline of the report,
  not a detail. Look at when the shared type changed: tests that nobody runs rot from there.
- **Packages were installed on another operating system** (a `node_modules` folder from Windows used in Linux or WSL).
  Don't reinstall in the user's folder. Clone the project into a temporary folder, install there and test there.
- **"0 tests" with exit code 0 or 1.** The filter matched nothing. Never report it as passed.
- **Watch mode.** Some commands never return. Use the "run once" form from the table.
- **Counts.** Compare the number of tests with the last run. A suite that shrank without a reason lost some tests.
- **No layout.** Vitest and Jest usually run without a real screen (jsdom, happy-dom). Every width is 0, nothing overlaps,
  and media queries don't apply.

### Angular

- `test` in `angular.json` names the runner: `@angular/build:unit-test` is usually Vitest, `...:karma` is Karma.
- One spec file with a type error stops the whole suite, and `--exclude` alone doesn't help, because the compiler still
  reads the file. To see the state of the rest, use a temporary tsconfig that leaves the file out
  (`--ts-config tsconfig.tmp.json`, plus `--exclude` for the same file), then delete it. Report the broken file first.
- `npx ng test --list-tests` (Vitest) shows which files the runner finds.
- Large projects can run out of memory: `NODE_OPTIONS=--max-old-space-size=4096`.
- **An endless loop from `effect()`.** An effect also reacts to every signal that is read inside the functions it calls, up
  to their first `await`. When such a function writes the same signal, it runs again and again. Look for this when the page
  keeps sending a request. `untracked(() => ...)` around the call is the usual fix.
- Without zone.js (the default in new projects), `fakeAsync` doesn't work. Use the runner's fake clock and
  `await fixture.whenStable()`.
- Signal inputs are set with `fixture.componentRef.setInput('name', value)`.
- With server rendering, `ng build` puts the page for the browser in `browser/index.csr.html`.

### React and Vue

- Neither Jest nor Vitest checks types.
- React's strict mode runs effects twice in development. Requests that are doubled only there are not a bug.
- `findBy...` waits for the element, `getBy...` doesn't.
- In Vue, wait with `await flushPromises()` after an answer, before you look at the screen.

### Next.js and Nuxt

- Async server components can't be rendered in a component test. Test them on the page, in a browser.
- `next dev` compiles a page on its first visit, so the first opening is slow. Measure on `next build` and `next start`.
- Data fetched on the server doesn't pass through the browser, so an answer made up in the browser doesn't change it.
  Start the app with an API address that points to a small stand-in server.

### Playwright

- First run on a machine: `npx playwright install` (on Linux CI: `npx playwright install --with-deps chromium`).
- Read `playwright.config.*` for `baseURL`, `webServer`, `globalSetup` and the projects before running anything.
  `globalSetup` may create users.
- `npx playwright test --list` shows what would run without running it.
- `--repeat-each 10` on one test tells a flaky test from a broken one. `--trace on` records why it failed.
- `-u` accepts every new screenshot. Look at them first.
- `test.fail()` passes while the bug exists and fails once it is fixed. Then remove that line.

### Cypress

- `cy.intercept` has to come before `cy.visit`, or the first requests are not caught.

## Making up the server's answers in a test

Angular, for one component or service. `verify()` fails when a request was sent that the test didn't expect:

```ts
TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
const http = TestBed.inject(HttpTestingController);
// ... create the component ...
http.expectOne((r) => r.url.endsWith('/orders')).flush('', { status: 500, statusText: 'Server error' });
http.verify();
```

Two answers in the wrong order, for a search box:

```ts
const [first, second] = http.match((r) => r.url.endsWith('/orders'));
second.flush(newer);
if (!first.cancelled) first.flush(older); // the page must still show the newer one
```

React and Vue, with MSW:

```ts
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

const server = setupServer(http.get('*/orders', () => new HttpResponse(null, { status: 500 })));
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
```

Playwright, for the whole page: `page.route(...)`, shown in [looking-at-pages.md](looking-at-pages.md).

## Size, speed and packages

- Bundle size: `ng build`, `vite build` and `next build` print it. In Angular, `budgets` in `angular.json` fail the build
  when it grows too much.
- Speed: `npx lighthouse <address> --view` on a production build. It needs Chrome.
- Packages with known holes: `npm audit --omit=dev`, `pnpm audit --prod`, `yarn npm audit` (Yarn 2 and later). These change
  nothing. `npm audit fix --force` does, and can move a package to a new major version, so don't run it without asking.
