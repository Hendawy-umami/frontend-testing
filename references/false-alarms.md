# What looks like a front-end bug and usually isn't

Read this before you confirm a problem. Each row is a reason to look once more, not a reason to drop the problem: check
it, and keep the problem if the check doesn't explain it away.

## The page looks wrong

| You see | Check first |
|---|---|
| The sign-in page, or an empty shell | You are not signed in, or the session has ended. Nothing you see is about the page you wanted |
| "Not allowed", or a page that sends you elsewhere | The test user's role. That may be the right answer |
| `undefined`, an empty field, a dash | Did the server send that field? If your made-up answer left it out, the real one may always have it |
| A raw key such as `orders.title` | The language file still loading in the first moment, or the development server serving an old one |
| A key that is in no language file, found by reading the code | Whether it ever shows. A title for an empty table is never seen when the table only appears with rows in it |
| A name or a company in English on an Arabic page | Data that people typed. Only the app's own texts count |
| Faded or half-moved parts, weak colours | A picture taken during an animation. Take it again after it ends |
| Another font | The font file didn't load, because this computer is offline or blocks that site |
| A page a few pixels wider than the screen | Measure it after the page has settled, and find the part that causes it. A vertical scroll bar takes about 15 px on Windows |
| Everything is a little different from the design | The browser's zoom, the screen's scale, or an older version of the design |

## The console and the requests

| You see | Check first |
|---|---|
| CORS error | The API doesn't allow this address, or the API failed before it could say so. Look at the request itself. On another port or machine this may be only the environment |
| 401 on the first request, then the same request with 200 | The app refreshing its token, as intended |
| The same request twice | In React's development mode, effects run twice on purpose. Check a production build |
| A cancelled request | The app cancels the old search when a new one starts. That is right |
| 404 for a `.js` file after a deploy | An old tab asking for files of the old version. Real if the app doesn't recover from it, but not a broken build |
| `NG0100` in the console | Angular says it only in development. The value on the screen may really be late, so look at it |
| Hydration warnings | A browser extension changes the page. Try a clean browser |
| Errors from other sites: maps, chat, analytics | This computer blocks them |
| A failed live connection (SignalR, WebSocket) | The service isn't running here. What the app does next is still worth testing |

## The test fails, not the product

| You see | Check first |
|---|---|
| "No provider for ..." or "Unknown element" | The component got a new dependency and its test didn't |
| The element is not there | The test looks before the data comes. Wait for it, as a user would |
| It fails only together with other tests | Something shared: a timer, `localStorage`, a mock that was not reset. Run it alone |
| It fails only at night, at month end or on one machine | The real clock, the time zone or the language of the machine |
| The expected text differs from the one on the screen | The text was changed on purpose. The history of the language file tells you when |
| A picture differs everywhere by a little | Another operating system or browser version. Fonts are drawn differently |
| Width, height or position is always 0 | The test runs without a real screen (jsdom). Test it in a browser |
| An end-to-end test times out | The API is slow or limits the number of requests, or data from an earlier run is in the way |
| The code you are reading doesn't match what happened | An old build or a cached page. Build again, and open the page in a clean browser |

## It can't happen

| You see | Check first |
|---|---|
| A value isn't checked before use | Whether the server can ever send it empty: the OpenAPI document or the server's code |
| HTML put on the page as it is | Where it comes from. Text that only the team can write, or that is cleaned first, is not a hole |
| A click on a `div` | A real button or link next to it may do the same with the keyboard |
| `left` or `right` in the styles | The page may turn it around elsewhere (`[dir=rtl]`), or it is in the middle anyway. Look at the picture |
| A failed request that becomes an empty list | The caller may show the error from somewhere else. Make the request fail and look at the page |
| A component with a bug that nobody shows | Search for where it is used. Dead code is not a problem for users |
