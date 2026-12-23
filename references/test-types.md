# Front-end test types

What each type answers, when it earns its place, and the traps that make it useless. Use the English or Arabic wording
from the first table when you explain a type to the user, so the whole team hears the same words.

- [At a glance](#at-a-glance)
- [Static checks](#static-checks) · [Unit](#unit) · [Component](#component) ·
  [Page with a made-up server](#page-with-a-made-up-server) · [Contract](#contract) · [End-to-end](#end-to-end) ·
  [Smoke](#smoke) · [Regression](#regression)
- [Forms](#forms) · [Routes and permissions](#routes-and-permissions) · [Network trouble](#network-trouble)
- [Languages and RTL](#languages-and-rtl) · [Screen sizes](#screen-sizes) · [Visual](#visual) ·
  [Accessibility](#accessibility) · [Other browsers](#other-browsers)
- [Speed](#speed) · [Security in the browser](#security-in-the-browser) · [Dates and times](#dates-and-times) ·
  [Server rendering](#server-rendering) · [Exploratory and UAT](#exploratory-and-uat)

## At a glance

| Type | The question it answers | بالعربي |
|---|---|---|
| Static checks | Is the code sound before it even runs? | هل الكود سليم قبل تشغيله؟ |
| Unit | Does one function or rule give the right result on its own? | هل الدالة أو القاعدة الواحدة تعطي النتيجة الصحيحة وحدها؟ |
| Component | Does this part of the screen work in all its states? | هل هذا الجزء من الشاشة يعمل في كل حالاته؟ |
| Page with a made-up server | What does the page show when the server is slow, empty or failing? | ماذا تعرض الصفحة إذا تأخر السيرفر أو رد فارغًا أو فشل؟ |
| Contract | Do the page and the server agree on the shape of the data? | هل الواجهة والسيرفر متفقان على شكل البيانات؟ |
| End-to-end (E2E) | Can a user finish the whole task in the browser? | هل يستطيع المستخدم إكمال المهمة كلها من المتصفح؟ |
| Smoke | Do the basics work after a deploy? | هل الأساسيات تعمل بعد الـ deploy؟ |
| Regression | Did the new change break something that worked? | هل كسر التعديل الجديد شيئًا كان يعمل؟ |
| Forms | Does it accept what is right, refuse what is wrong, and lose nothing? | هل النموذج يقبل الصحيح ويرفض الخطأ ولا يضيع ما كُتب؟ |
| Routes and permissions | Does each link open for the right person, and only for them? | هل يفتح كل رابط للشخص المسموح له فقط؟ |
| Network trouble | What does the user see when the connection drops? | ماذا يرى المستخدم إذا انقطع الاتصال؟ |
| Languages and RTL | Is every text translated, and is the Arabic layout right? | هل كل النصوص مترجمة، والشاشة سليمة بالعربي؟ |
| Screen sizes | Does it work on a phone as well as on a computer? | هل تعمل على الموبايل كما تعمل على الكمبيوتر؟ |
| Visual | Did the look of a screen change by accident? | هل تغيّر شكل الشاشة من غير قصد؟ |
| Accessibility | Can everyone use it, also with a keyboard or a screen reader? | هل يستطيع الجميع استخدامها، حتى بالكيبورد أو قارئ الشاشة؟ |
| Other browsers | Does it work in the browsers people really use? | هل تعمل على المتصفحات التي يستخدمها الناس؟ |
| Speed | Does it open and react quickly? | هل تفتح وتستجيب بسرعة؟ |
| Security in the browser | Can someone run their own code in the page, or read what they shouldn't? | هل يستطيع شخص تشغيل كود داخل الصفحة أو قراءة ما لا يخصه؟ |
| Dates and times | Is the day right for a user in another time zone? | هل اليوم صحيح لمستخدم في منطقة زمنية أخرى؟ |
| Exploratory | What do the scripted tests not see? | ما المشاكل التي لا تراها الاختبارات المكتوبة؟ |
| UAT | Is this what the client asked for? | هل هذا ما طلبه العميل؟ |

The cheap types run often and point straight at the fault. The expensive ones run rarely and prove that the pieces work
together. Test each rule at the cheapest level that can catch its failure, and keep the browser for what only it can see.

## Static checks

Types, lint, template checks, formatting. They take seconds. In Angular, `strictTemplates` makes the compiler check the
templates too; without it a wrong input name is found by a user. A clean lint says nothing about behaviour, so never
report it as "tested".

## Unit

**Use for** calculations, formatting, validators, mappers, filters, anything with a rule and no screen.

Control time and the time zone. A test that reads the real clock fails at midnight, at month end, or on another machine.

**Traps:** checking that a mock returned what the mock was told to return; a test that repeats the implementation.

## Component

**Use for** one part of the screen: what it shows for each input, and what it sends out when the user acts.

- Cover loading, empty, error, full, and one very long text.
- Find elements by role, label or text, as a user does. A test that looks for a CSS class breaks when nothing is wrong.
- Fake the network at its edge (Angular's `HttpTestingController`, MSW), so that the component's own services still run.
- Check what the user would notice: a message appears, a button is disabled, one request is sent.

**Traps:** a file that only checks "should create"; replacing the template or switching off unknown elements, because then
the real template is never tested; replacing the translation service with one that returns the key, because then every text
looks right; one giant snapshot nobody reads; a test without a real screen that claims to check layout.

## Page with a made-up server

The whole page runs in a real browser and the test decides what the server answers. This is the best value in front-end
testing: every state can be shown, nothing real is changed, and no account is needed.

For each page that loads data: none, one, many; slow; 401, 403, 404, 409, 422, 500; offline; one part fails while the rest
works. How to do it is in [looking-at-pages.md](looking-at-pages.md).

**Traps:** made-up answers that the real server could never send; or that were right last year. Copy the shape from the
server's OpenAPI document or a real answer.

## Contract

**Use when** the server is developed or released separately, and whenever an API client, a data model or an enum changes.

1. Generate the client's types from the server's OpenAPI document and let the compiler find the differences.
2. If the types are written by hand, compare them with that document: names, required fields, empty values, enum values,
   dates.
3. Consumer-driven contracts (Pact) when several teams depend on one API.

**Traps:** an enum sent as a number and read as a name; a date without a time zone; a field that can be empty and shows up
as `undefined`; a new enum value that shows up as code on the screen.

## End-to-end

**Use for** the few journeys that would stop the work if they broke: sign in, buy or book, sit the exam, issue, approve.
Everything else belongs at a cheaper level.

- Own accounts and own data. Set data up through the API, and use the screen only for what is being tested.
- Locate by role, label or a test id. Wait for a condition, never for a number of seconds.
- Each test runs alone and in any order.
- Know the environment before the run: the address, the API and the database behind it, rate limits, and whether it sends
  real e-mails.

**Traps:** a retry that hides a flaky test; leftovers that make the second run fail; testing every validation message in the
browser; `test.fail()` left behind after the bug was fixed.

## Smoke

Five to ten checks right after a deploy: the app opens, sign-in works, the main list loads, the version is the one just
deployed, no error in the console, and an old open tab still works (a deploy removes the files it was about to load). Under
five minutes. If they only read, they can run on production.

## Regression

Not a separate tool: it is running the existing tests again after a change. It grows by one test for every bug that was
fixed, so the same bug can't come back quietly. That only works if the tests run automatically; see
[setup-and-ci.md](setup-and-ci.md).

## Forms

| Case | What should happen |
|---|---|
| Sent empty, or in a wrong format | Nothing is sent. Each message is next to its field, and the first wrong field gets the focus |
| The limit, and just past it | Accepted, refused |
| Spaces around a value, Arabic digits (٠١٢), pasted text, an emoji | Cleaned or refused with a clear message, never saved broken |
| The server refuses it | What was typed stays. The message is the server's reason, not a general guess |
| A double click on save | One request |
| Leaving with unsaved changes | A warning, if other forms have one |
| A file: wrong type, too large, the same file again, cancelled halfway | A clear message, and the field can be used again |
| Saved | The user can see that it was saved, and the new value is there after a refresh |

## Routes and permissions

- Each link opened directly, after a refresh, and with back and forward. Filters and the page number survive.
- Signed out: the sign-in page, then back to the page that was asked for. The address to go back to must not lead to
  another site.
- Each role that may open it, and one that may not. A clear page, not an empty screen or an endless redirect.
- A link to something that was deleted.
- Signing out in one tab while another is open, and a session that ends while a form is half filled.

A hidden button is not protection. Whether the server refuses is the back end's test.

## Network trouble

Slow, offline, and back online. The user sees that something is happening, then what went wrong, and can try again. When an
old answer arrives after a newer one (typing in a search box, switching tabs), the newer one stays.

A page opens without the services it can do without: notifications, chat, analytics. Make each of them hang, then fail. A
live connection waits longer between tries, and stops after some of them. Count its requests for half a minute.

## Languages and RTL

The texts themselves are checked by `check-translations.mjs`. Then look at each page in each language. The list of what goes
wrong in right-to-left layouts is in [looking-at-pages.md](looking-at-pages.md#right-to-left).

## Screen sizes

A phone (375 px wide), a tablet (768) and a computer (1280), and any width in between where the layout changes. No sideways
scrolling of the page, nothing cut off, menus and dialogs that can be reached and closed, and buttons large enough for a
finger. Turn the phone, and open the keyboard on a form.

## Visual

**Use after** changing shared styles, a theme or a shared component. Compare screenshots with an approved baseline.

- Freeze what moves: data, clock, animations, fonts.
- Take the baseline and the comparison on the same operating system and browser. Different font rendering looks like a
  change.
- A person looks at each difference before the new picture becomes the baseline.

## Accessibility

Run an automatic check (axe) on the main pages, then do by hand what it can't judge: finish the task with the keyboard
only, see where the focus is, open and close a dialog, hear sensible names in a screen reader, zoom to 200%, and check text
contrast (4.5:1 for normal text, WCAG AA). Automatic tools find only some of the problems, so report "no automatic
findings", not "accessible".

**Trap:** axe skips the colours of most Arabic text. It takes joined letters for an icon font (seen in axe-core 4.14.1).
`check-pages.mjs` corrects this. With axe alone, check the colours on the English version of the page.

## Other browsers

Pick the browsers and phones the users really have, from analytics if there are any. Run the smoke set on each, not the
whole suite. Safari (WebKit) and small phones find most of the surprises.

## Speed

Measure the production build, not the development server. Google's limits for "good", measured on real visits: largest part
painted within 2.5 seconds (LCP), reaction to a click within 200 ms (INP), and layout shift at most 0.1 (CLS).

- Compare the bundle size with the last release.
- Open a list with as many rows as the largest customer has.
- Count the requests of one page, and look for the same one sent twice.
- Open and leave a page ten times. Memory and timers should not grow.

One measurement on one computer is a hint, not a result.

## Security in the browser

Only on the team's own system.

- Put `<img src=x onerror=alert(1)>` in each free text that is shown somewhere else: names, comments, rich text, file names.
  It must show as text.
- What is in the bundle is public: no secret keys, no hidden admin data.
- Where the sign-in token is kept. In localStorage, any script on the page can read it.
- An address to return to after sign-in must stay on this site.
- Packages with known holes: `npm audit --omit=dev`.

Report what is exposed and how to fix it, and share the details privately, not in a public issue.

## Dates and times

Set the browser to a zone ahead of UTC (Africa/Cairo, Asia/Riyadh) and one behind it (America/New_York). Pick a day and look
at what is sent and what is shown: the day must not move. Try the end of a month, 29 February, and the days when summer time
starts and ends.

## Server rendering

For Next.js, Nuxt and Angular with server rendering: the page has its content before the scripts run, the console has no
hydration error, nothing of one user is cached for another, and code that needs `window` doesn't run on the server.

## Exploratory and UAT

A person is needed to judge whether it is clear, and whether it is what was asked for. Formats for both, and for bug
reports, are in [manual-testing.md](manual-testing.md).
