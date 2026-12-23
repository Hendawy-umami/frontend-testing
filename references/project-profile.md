# The project's own TESTING.md

This skill is the same for every front end. What is special about one project goes in a `TESTING.md` at that project's root,
and it wins over the skill. Create or change it only after the user agrees.

Write only what you ran or read, and leave out a heading that has nothing under it. Never put a password, token or key in
it: name the place where it is kept.

If the project already has a testing document (for example `docs/testing.md` or `e2e/README.md`), add to that one instead of
starting a second.

## Template

```markdown
# Testing <project>

_Last checked: <date>_

## Run the tests

| What | Command | Takes | Needs |
|---|---|---|---|
| Fast tests | | | |
| All tests | | | |
| In a browser | | | |

## Start the app

The command, the address, and which file decides which API it talks to.

| Environment | App address | API behind it | Tests may change data? |
|---|---|---|---|
| Local | | | |
| Staging | | | |

## Open a page directly

- **Language:** where the app keeps it, and its values (for example localStorage `lang`: `ar`, `en`).
- **Session:** where it is kept and what a page needs, so that it can be made up for tests without a server.
- **Main pages:** their addresses, and who may open them.

## Test accounts

Which roles exist, and where to get the sign-in details (not the details themselves).

## What the tests can't see

Replaced templates, made-up answers, pages that nothing opens in a browser.

## Traps

What surprised someone before: a rate limit, a page that needs a second service, a test that must run alone.

## Known failures

| Test | Since | Why | Owner |
|---|---|---|---|

## What we don't test, and why
```
