# Setting up front-end tests, and running them in CI

- [A front end with no tests](#a-front-end-with-no-tests)
- [Tools when nothing is chosen yet](#tools-when-nothing-is-chosen-yet)
- [Many tests that prove nothing](#many-tests-that-prove-nothing)
- [A suite that is already broken](#a-suite-that-is-already-broken)
- [CI: what runs when](#ci-what-runs-when)
- [GitHub Actions example](#github-actions-example)

Adding packages, config files or CI steps changes the project for the whole team, so show the plan and get a yes first.

## A front end with no tests

Don't try to cover the old code. Go in this order and stop when the risk is acceptable:

1. Run the production build automatically on every pull request.
2. One journey in a browser: sign in, open the main page, finish the most important task.
3. For each important page: loading, empty, failed, full, with a made-up server.
4. Unit tests for the riskiest rules: prices, dates, permissions, validation.
5. From then on, one test with every bug fix and every new rule.

## Tools when nothing is chosen yet

Use what the framework's own project template gives, unless the team has a preference.

| Stack | Unit and component | Made-up server | Browser |
|---|---|---|---|
| Angular | The runner its CLI version creates (Vitest in recent versions) | `HttpTestingController` | Playwright |
| React, Vue, Svelte, Next.js, Nuxt | Vitest and Testing Library | MSW | Playwright |

Accessibility: `@axe-core/playwright` in the browser tests. Pictures: Playwright's `toHaveScreenshot`.

## Many tests that prove nothing

Tools create a test file with every component, and it only checks "should create". Hundreds of them look like coverage, take
time, and break whenever a component gets a new dependency.

Don't delete them without asking. When you touch a component, replace its "should create" with one test of what it does.
Start with the features the scan shows as having nothing else.

## A suite that is already broken

Tests that nobody ran for months fail for old reasons. Turning CI on in that state gives a red light that everyone learns
to ignore.

1. Get it to build. Count what passes and what fails.
2. Group the failures by cause. A few causes usually explain most of them.
3. For each group, decide: a real bug, or a test that wasn't updated? Fix or report the bugs; update the tests.
4. Anything left goes in a list with an owner and a date, and is marked as skipped with the reason beside it.
5. Now turn CI on, green, and keep it green.

## CI: what runs when

| When | What | If it fails |
|---|---|---|
| Every pull request | Types, lint, production build, component tests, language files | It can't be merged |
| After a deploy to a test environment | Smoke in a browser | Tell the team, stop the promotion |
| Every night | All journeys, in every language, a phone size, a second browser, accessibility | Someone looks in the morning |
| Before a release | Pictures, speed, a person's look at the main pages | No release |

- The deploy job depends on the test job, so code with failing tests is never deployed.
- CI runs the same commands as people do on their machines.
- Keep the pull request part near ten minutes. Slower than that, people stop waiting for it.
- Journeys that need a server run against a test environment, never against production data.
- Keep the pictures and traces of failed runs, so nobody has to guess what the page looked like.
- "Can't be merged" is a repository setting (branch protection or a ruleset). A repository admin has to turn it on.

## GitHub Actions example

Start from the project's existing workflows and match their style and action versions. Then change the commands to what the
project really uses.

```yaml
name: tests
on:
  pull_request:
  workflow_call: # lets the deploy workflow run these tests first

jobs:
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-node@v6
        with:
          node-version-file: .nvmrc # or node-version: 22
          cache: npm
      - run: npm ci
      - run: npm run build
      - run: npm test -- --no-watch # Angular. Vitest: npx vitest run
```

Browser tests, when the project has Playwright:

```yaml
  browser:
    runs-on: ubuntu-latest
    timeout-minutes: 30
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-node@v6
        with:
          node-version-file: .nvmrc
          cache: npm
      - run: npm ci
      - run: npx playwright install --with-deps chromium
      - run: npx playwright test --project=chromium
      - uses: actions/upload-artifact@v6
        if: failure()
        with:
          name: playwright-report
          path: playwright-report/
```

In the deploy workflow, make the deploy wait for them:

```yaml
jobs:
  tests:
    uses: ./.github/workflows/tests.yml
  deploy:
    needs: tests
    # the existing deploy steps
```
