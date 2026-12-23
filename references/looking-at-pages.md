# Looking at pages in a browser

How to open the pages of an app you don't know, in every state, and what to look for in the pictures.

- [Before the first page](#before-the-first-page)
- [Signed in](#signed-in)
- [Made-up answers](#made-up-answers)
- [What to look for](#what-to-look-for): [states](#states) · [right-to-left](#right-to-left) · [sizes](#sizes) ·
  [keyboard](#keyboard)
- [When the script isn't enough](#when-the-script-isnt-enough)

## Before the first page

Find these four in the code. They take a few minutes once, and belong in `TESTING.md` afterwards.

| What | Where to look |
|---|---|
| The command that starts the app, and its address | `scripts` in `package.json`; `.env*`; `serve` in `angular.json`; `vite.config.*`. Usual ports: Angular 4200, Vite 5173, Next.js and Nuxt 3000 |
| The API's address | `environment*.ts`, `.env*`, `proxy.conf.json`, `next.config.*`. Check which file the start command uses |
| Where the language is kept | Search for `setItem(`, `cookie` and `use(` in the translation service. It is a localStorage value, a cookie, or part of the address (`/ar/orders`) |
| Where the session is kept, and what a page needs | The sign-in service and the route guards: a token, a list of permissions, a user object |

Start the app in the background and wait until its address answers. Stop it when you finish. If port 4200 is already taken,
the user is running it: use theirs, and don't stop it.

Check that `check-pages.mjs` opened the page you meant. If it says the app went to its sign-in page, you tested the sign-in
page.

## Signed in

**With the real server.** The user signs in themselves:

```bash
node "<this skill's folder>/scripts/check-pages.mjs" --sign-in http://localhost:4200/login
```

A window opens, and the script continues when they are in. It waits up to five minutes, so give the command that much time,
and tell the user that you are waiting for them. It prints a `--state` file for the next runs. Never ask for the password,
and delete that file at the end, because it lets anyone in as that user. If the project's end-to-end tests already save a
sign-in, `--state` takes that file too.

**Without a server.** Put a made-up session where the app keeps it, and make up every answer. A front end can't check a
token's signature, so a made-up token with a date in the future is enough for the page to open:

```bash
node -e 'const p=o=>Buffer.from(JSON.stringify(o)).toString("base64url");console.log([p({alg:"none"}),p({sub:"1",name:"Test User",exp:Math.floor(Date.now()/1000)+86400}),"x"].join("."))'
```

```bash
node "<this skill's folder>/scripts/check-pages.mjs" http://localhost:4200/orders \
  --local "accessToken=<the made-up token>" --local 'permissions=["*"]' \
  --answer 'app/orders={"items":[],"totalCount":0}' --answer 'api.example.com={}'
```

Add a last `--answer` that catches everything else on the API's address. The first one that fits is used, so put the exact
ones before it. This way nothing reaches the real server.

If the app keeps a live connection (SignalR: `hubs/negotiate`), give it an answer of its own, such as
`--answer "hubs/negotiate=slow" --answer "hubs/negotiate={}"`, or its errors cover everything else. Then test the page once
with that connection failing (`=503`) and once hanging (`=slow`).

## Made-up answers

`--answer "part of the address=what"`. On Windows: in Git Bash, don't start the part with a slash (`app/orders`, not
`/app/orders`), or the shell turns it into a folder name. In PowerShell, put JSON in a file, because the shell takes its
quotes out.

| What | Shows |
|---|---|
| `={"items":[]}` or `=empty.json` | Empty. Copy the shape from a real answer, the API client's types or the OpenAPI document |
| `=many.json` | One row, 200 rows, a name of 80 letters, a field that is `null`, an enum value the app doesn't know |
| `=500`, `=404`, `=403`, `=401` | What the user is told. After 401, the sign-in page |
| `=offline` | The same, without a connection |
| `=slow` | Six seconds of waiting, with a picture of the page while it waits. Then the next `--answer` that fits, or the real server |

Fail one request at a time. When everything fails at once you only see the first problem.

`--click "Details"` clicks a tab, a button or a link by its name before looking, so a dialog or a second tab can be seen
too. Clicking "Save" on an empty form is a quick way to see all its messages: requests that change data are stopped.

## What to look for

Open each picture and go through the list that fits. Write down what you see before you look for its cause.

### States

- **Loading:** something shows that the page is working. The layout doesn't jump when the data comes.
- **Empty:** it says that there is nothing yet, and what to do next. With a filter on, it says that nothing fits the filter.
- **Failed:** it says so, in the user's language, and offers another try. Not "no data", not a zero, not an endless loader,
  not an error code. A count or a total next to it is not shown as 0. A message that fades away after a few seconds is not
  enough: read what is left on the page without it.
- **Part of it failed:** the rest still works.
- **Not allowed, not found:** a clear page, with a way back.
- **Full:** long names don't break the row, an empty field shows a dash and not `undefined` or a lonely `%`, and a number
  has its unit.

### Right-to-left

- The whole page is mirrored, also dialogs, menus, side panels and messages, which are often drawn outside the page's main
  part.
- Arrows for back, next and "more" point the other way. Clocks, ticks, play buttons and logos don't.
- Numbers with a sign, phone numbers, dates, codes, file names and e-mails keep their order inside Arabic text. `+8%` that
  shows as `8%+`, or a phone number whose first part is at the wrong end, needs `dir="ltr"` or `<bdi>`.
- Fields for e-mail, phone, address and code are typed from left to right.
- Tables start on the right, also the column that stays in place and the sort arrow. Charts, progress bars and steps run
  from the right.
- Arabic letters are joined: no `letter-spacing`. Their tops and bottoms aren't cut by a tight line height.
- One kind of digit on a page, 123 or ١٢٣, as the project decided.
- Counts have the right form: 1 طلب، طلبان، 3 طلبات، 11 طلبًا.
- Searching for "احمد" finds "أحمد", if the page filters the list itself.
- Then look at the English page again. A fix for Arabic often breaks it.

### Sizes

- The page doesn't scroll sideways. A wide table scrolls inside its own box.
- The menu can be opened and closed, and dialogs fit, with their buttons in reach.
- Nothing lies on top of something else: badges, sticky headers, floating buttons, cookie notices.
- Buttons and links are far enough apart for a finger.

### Keyboard

The script can't judge this. In a visible browser, without the mouse: Tab moves in a sensible order and you can always see
where you are; Enter and Space work on everything that can be clicked; a dialog keeps the focus inside, closes with Escape,
and gives the focus back.

## When the script isn't enough

- **A journey of several steps:** an end-to-end test with the project's own tool. With Playwright, a made-up answer is one
  line:

  ```ts
  await page.route('**/api/app/orders*', (route) => route.fulfill({ json: { items: [], totalCount: 0 } }));
  ```

  When the API has another address than the app, the answer also needs
  `headers: { 'access-control-allow-origin': '<the app's address>', 'access-control-allow-credentials': 'true' }`, or the
  browser refuses it and the page looks broken.

- **The user's own browser is open for you** (Claude in Chrome or a similar tool): good for a page that needs their
  session. The rules in SKILL.md still count: a click on a shared server changes real data.
- **No browser at all here:** give the user the exact command, and ask for the output and the pictures.
