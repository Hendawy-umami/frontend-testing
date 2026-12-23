# Manual testing: test cases, exploratory sessions, UAT, bug reports

For work a person does by hand: QA, a client, or you in a browser.

## Test cases

Write for someone who has never seen the feature. They should not have to ask a question to run a case.

- Write in the tester's language, and copy button and field names exactly as they appear on the screen.
- One case checks one thing. Steps are actions; the expected result is something the tester can see.
- Say which account to use and what data must exist first. Never write a real password in the file; say where to get it.
- Put the cases in the order they would be run, so one case's result can feed the next.
- Write only what the product really does. Check the code or the screen instead of guessing a label or a rule.

```markdown
# Test cases: <feature>

**Environment:** <URL>  **Version:** <build or date>  **Accounts:** <roles, and where to get them>
**Before you start:** <data that must exist>

| ID | What it checks | Steps | Expected result | Result | Notes |
|---|---|---|---|---|---|
| REF-01 | A refund before the exam is accepted | 1. Sign in as a candidate with a paid booking. 2. Open "My bookings". 3. Choose "Request refund" and confirm. | The status becomes "Refund requested", and an e-mail arrives | | |
| REF-02 | A refund after the exam started is refused | 1. Open a booking whose exam has started. | "Request refund" is not shown | | |
```

`Result` is Pass, Fail or Blocked. Blocked means the case could not be run, and the note says why.

**Cases people forget**, to pick from:

- Each role that may do it, and one that may not
- Empty form, wrong format, the longest text allowed, the limit and just past it
- Double click on save, refresh halfway, the back button, the same page open in two tabs
- A slow or lost connection, and what the page says then
- A page opened by its link, also while signed out
- Arabic and English, a phone screen, the keyboard only, printing, and the exported file
- An existing record from before this change

If the cases go into a spreadsheet or a test management tool, keep the same columns.

## Running cases in a browser

If you have browser tools and the user wants you to run the cases, the rules in SKILL.md apply. Find out first which server
the app talks to, use test accounts, let the user sign in themselves, and stop before a step that pays, deletes, or messages
real people. Record each case as you go: Pass, Fail or Blocked, with what was on the screen.

## Exploratory session

A goal, a time limit, and notes:

```markdown
**Goal:** find out what happens when a booking changes while someone is paying for it
**Time:** 45 minutes  **Where:** <environment>
**Tried:**
**Found:**
**Questions for the team:**
```

## UAT

The client confirms that this is what they asked for, so the cases come from the requirements, in the client's words. For
each requirement: the scenario, who tries it, accepted or not, and their comment. End with an agreed list of what must be
fixed before launch and what can wait.

## Bug report

```markdown
**Title:** <what goes wrong, and where>
**Seriousness:** critical (data loss, money, security, everyone blocked) | high (main task blocked) | medium (there is a
way around it) | low (cosmetic)
**Environment:** <address, version, browser, screen size, language, account role>
**Steps:**
1.
**Expected:**
**Actual:** <the exact message, and a screenshot>
**How often:** every time | sometimes (x of y tries)
**Notes:** <when it started, related change, error in the console or log>
```

Report what was seen, and keep the suspected cause apart from it. Leave passwords, tokens and personal data out of the
text and the screenshots. If the project keeps its bugs in a tracker or a file of its own, use that place and its format.
