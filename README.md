# frontend-testing guide

**English** · [العربية](#دليل-frontend-testing)

This skill makes Claude test the front end of any project: pages, components, forms, links, translation, the Arabic layout, screen sizes and accessibility. It runs the tests, opens the pages in a real browser, and at the end writes a Markdown file that explains the problems it found, with pictures. It writes a problem down only after reproducing it and looking for its cause in the code.

It is for front ends only and doesn't test the server. For that there is [backend-testing](https://github.com/Hendawy-umami/backend-testing). You don't need to know the types of tests before you use it.

## Quick start

1. Open a terminal in the project's folder and run this. If it asks to install `skills`, type y.

   ```bash
   npx skills add Hendawy-umami/frontend-testing -a claude-code -a cursor --copy -y
   ```

2. Commit the new files, so that everyone who pulls the project gets the skill.
3. Open a new Claude Code session in the project and type:

   ```text
   /frontend-testing Certificates
   ```

## How to use it

Type `/` and the first letters of its name, then pick it from the list:

<img src="assets/slash-command.png" alt="Claude Code shows /frontend-testing in the list of commands while you type" width="560">

After the name, write what you want tested:

| You type | What it tests |
|---|---|
| `/frontend-testing the whole project` | Every feature, starting with the riskiest |
| `/frontend-testing Certificates` | That one feature: its tests, its texts and its pages |
| `/frontend-testing my current changes` | What you changed, and the pages that use it |
| `/frontend-testing` | Asks you first: the whole project, a feature, or your changes? |

A large project doesn't finish in one run. It tells you which features it takes this time, and the report shows what was checked and what wasn't, so the next run can continue from there.

You can also ask for:

| Request | What it does |
|---|---|
| Check the translation and the Arabic pages | Compares the language files with the code, then opens the pages in Arabic |
| What does the orders page show when the server is down? | Makes the server's answer fail, and shows you the picture |
| What isn't covered by tests? | Gives you the most important gaps, five at most, ordered by risk |
| Write tests for the booking form | Writes the normal cases, the limits and the errors, and shows that each test catches the mistake |
| Are the problems in the last report fixed? | Repeats each problem, and writes which are fixed and which are still there |
| Can we deploy? | Answers ready, not ready and why, or can't tell yet |
| Write test cases for the QA team | Steps and expected results that a person can follow |
| Run the tests on every pull request | Suggests a CI step, and waits for your yes before adding it |

## What happens, step by step

1. **It gets to know the project.** It reads the project's notes and finds the framework, the features, the existing tests and what those tests can't see. This step only reads.
2. **It sets the scope.** The whole project, a feature or a change. Then it picks the types of tests by risk.
3. **It checks which server the app talks to.** An app on your computer often uses a server that everyone shares.
4. **It runs the tests and checks the texts.** Then it writes the missing tests in the project's own style.
5. **It opens the pages.** In each language, on a computer and on a phone, and with the server empty, slow or failing. It looks at a picture of each.
6. **It confirms every problem.** See below.
7. **It writes the report and checks it.** A new Markdown file, then a short summary in the chat.

## Opening the pages

| Question | Answer |
|---|---|
| Does the app have to run? | Yes. Claude starts it, or uses the one you already have open |
| What about pages behind a sign-in? | A browser window opens and you sign in yourself. Claude doesn't ask for your password |
| Can it work without a server? | Yes. It makes up the server's answers, so every case can be seen and nothing real changes |
| Can it change data by mistake? | The tool that opens the pages stops requests that could change data, unless you allow them |
| What does it need? | Playwright, and Chrome or Edge. If the project doesn't have Playwright, Claude installs it in a temporary folder, not in your project |

## How do we know the problems are real?

A failing test, or a screen that looks wrong, is only a suspicion. It goes in the report as a problem only after these questions:

| Question | If the answer is no |
|---|---|
| Does it happen again? It is repeated at least twice | It isn't written as a problem |
| Is the rule written in the design, in a document, in the code or in your request? | It becomes a question for the team |
| Is the test itself right, and not out of date? | It goes under "Failed, but not a product problem" |
| Is the environment right? A current build, a running server, the right role | The same section |
| Is it the front end's fault, and not a wrong answer from the server? | It goes under "Problems that come from the back end" |
| Can a user really reach it? | It is left out |
| Is the cause known in the code? | It is written, with a note that the cause isn't known yet |

Then a small tool compares the report with the real code: does every file, line and picture exist, does the quoted code match, does every problem have its evidence? Last, Claude repeats each problem once more before handing over.

Nothing can guarantee 100%. That is why every problem comes with the command or the steps that repeat it, so you can check it yourself.

## What is in the report?

The file is saved inside the project, in the `test-reports` folder, with a name like `2026-12-23-orders.md`, and its pictures are in a folder with the same name. It is written in the language you use with Claude, and it isn't committed for you. It has:

- The summary: scope, environment, browser and screen sizes, number of problems, and how many tests passed and failed.
- The confirmed problems, the most serious first.
- Problems that come from the back end, and questions for the team where a rule isn't written anywhere.
- What failed without being a product problem, and what wasn't tested and why.
- The new tests, and the commands that ran.

This is what one problem looks like, from a demo project:

> **Problem 1: The page says there are no orders when loading them fails**
>
> **Seriousness:** High, because people act on something that isn't true.
>
> **Where it shows:** The "My orders" page, in every language and on every screen size.
>
> **What happens:** An error message appears for a moment. After it fades away, the page says "No orders".
>
> **Expected:** A message that stays, with a button to try again.
>
> **Where the rule is written:** `docs/ui-guide.md:14`
>
> **Cause:** In `src/orders/orders.store.ts:48`, a failed request becomes an empty list.
>
> **Suggested fix:** Remember that loading failed, and show the error in place of the list.
>
> **Repeated:** 3 of 3

| When the server answers | When it fails |
|---|---|
| <img src="assets/orders-loaded.png" alt="An Arabic demo page with a list of three orders" width="400"> | <img src="assets/orders-failed.png" alt="The same page says in Arabic that there are no orders, although loading failed" width="400"> |

Right after it come the code that causes it, the command that repeats it, and the output.

## What it won't do without your yes

- Commit or push.
- Send, save or delete anything on a server that others use. In production it only opens pages, and only if you asked for it.
- Add a library, a config file or a CI step.
- Fix product code when you only asked for a test.

And some things it never does:

- Ask for your password, or keep your sign-in after the testing is over.
- Delete or loosen a failing test, or accept a new screenshot, to make the result green.
- Say "passed" about something it didn't run.

**Note:** these are instructions that Claude follows, not a technical lock. The real protection is access, so test with an account that can't do harm.

## All tests passing isn't enough

Most front-end tests run without a real screen, so they can't see that two things overlap or that the Arabic page is broken. Many only check that the component was created. Others replace the server and the texts with made-up ones, so a wrong text looks right to them. So every test can pass while the page can't be used. The skill finds what the tests can't see, then opens the pages and looks.

## Types of tests

| Type | The question it answers | When we need it |
|---|---|---|
| Static checks | Is the code sound before it even runs? | With every change |
| Unit | Does one function or rule give the right result on its own? | For every calculation, date or rule |
| Component | Does this part of the screen work in all its states? | When a component changes |
| Page with a made-up server | What does the page show when the server is slow, empty or failing? | For every page that loads data |
| Contract | Do the page and the server agree on the shape of the data? | When the API changes |
| End-to-end (E2E) | Can a user finish the whole task in the browser? | Only for the most important tasks |
| Smoke | Do the basics work after a deploy? | After every deploy |
| Regression | Did the new change break something that worked? | Before every merge |
| Forms | Does it accept what is right, refuse what is wrong, and lose nothing? | When a form changes |
| Routes and permissions | Does each link open for the right person, and only for them? | When a page or a role is added |
| Network trouble | What does the user see when the connection drops? | For pages people use for a long time |
| Languages and RTL | Is every text translated, and is the Arabic layout right? | When a text or a page is added |
| Screen sizes | Does it work on a phone as well as on a computer? | When a layout changes |
| Visual | Did the look of a screen change by accident? | When shared styles change |
| Accessibility | Can everyone use it, also with a keyboard or a screen reader? | For every new page, and before a release |
| Other browsers | Does it work in the browsers people really use? | Before a release |
| Speed | Does it open and react quickly? | For large lists, and before a launch |
| Security in the browser | Can someone run their own code in the page, or read what they shouldn't? | When people's text is shown to others |
| Dates and times | Is the day right for a user in another time zone? | For every date that is picked or shown |

## Updating, and other ways to install

**To update,** run the same command from the quick start again, then commit.

**Just for you, in all your projects,** add `-g`:

```bash
npx skills add Hendawy-umami/frontend-testing -g -a claude-code -a cursor --copy -y
```

**In the Claude app:** turn the `frontend-testing` folder into a ZIP file, then on the Plugins page choose Add, then Upload plugin. If you don't see that option, ask your organization's admin. ([About this page](https://support.claude.com/en/articles/17740565-manage-plugins-skills-and-connectors-from-one-plugins-page))

The tools in `scripts` need Node.js 18 or later. The skill works without it too, but then Claude does the scanning and checking itself.

## Each project has its own file

The skill is the same for every project. What is special about one project, such as its commands, its addresses, where it keeps the language and its test accounts, goes in a `TESTING.md` file inside that project. Claude reads it first, and offers to create it if there isn't one. Don't put passwords in it.

## What is in this folder?

| File | What it holds |
|---|---|
| `SKILL.md` | The main instructions that Claude follows |
| `scripts/scan.mjs` | The scanner: lists the features, the existing tests, what they can't see, and risky spots. It changes nothing |
| `scripts/check-translations.mjs` | Compares the language files with each other and with the code. It changes nothing |
| `scripts/check-pages.mjs` | Opens pages in a real browser, takes pictures and lists what a user would notice |
| `scripts/check-report.mjs` | The checker: compares the report with the real code and pictures. It changes nothing |
| `references/looking-at-pages.md` | How to open any page in any state, and what to look for |
| `references/report.md` | The report's template, and how to write it |
| `references/false-alarms.md` | What looks like a problem and isn't, and how to make sure |
| `references/test-types.md` | Every type in detail: when to use it, and its common mistakes |
| `references/stacks.md` | Commands for each stack: Angular, React, Vue, Next.js, Playwright and Cypress |
| `references/setup-and-ci.md` | Adding tests to a new project, and running them in CI |
| `references/manual-testing.md` | Test cases, UAT and bug reports for people who test by hand |
| `references/project-profile.md` | The template for `TESTING.md` |
| `assets/` | The pictures in this guide |

You can run the tools on their own:

```bash
node scripts/scan.mjs path/to/project
node scripts/scan.mjs path/to/project --feature Certificates
node scripts/check-translations.mjs path/to/project
node scripts/check-pages.mjs http://localhost:4200/orders --lang ar
```

## Improving it

If the skill makes a mistake, or writes a problem that isn't real, add the reason to `references/false-alarms.md` and open a pull request, so it doesn't happen to anyone else. General rules belong here; what concerns one project belongs in that project's `TESTING.md`. After the merge, update each project with the same install command.

---

<div dir="rtl">

# دليل frontend-testing

**العربية** · [English](#frontend-testing-guide)

هذا الـ skill يجعل Claude يختبر الفرونت إند لأي مشروع: الصفحات، والـ components، والنماذج، والروابط، والترجمة، وشكل الصفحة بالعربي، ومقاسات الشاشات، وسهولة الوصول. يشغّل الاختبارات، ويفتح الصفحات في متصفح حقيقي، وفي النهاية يكتب ملف md يشرح المشاكل التي وجدها مع الصور. ولا يكتب مشكلة إلا بعد أن يعيد إنتاجها ويبحث عن سببها في الكود.

هو للفرونت إند فقط، ولا يختبر السيرفر. للسيرفر يوجد [backend-testing](https://github.com/Hendawy-umami/backend-testing). ولا تحتاج أن تعرف أنواع الاختبارات قبل أن تستخدمه.

## ابدأ من هنا

1. افتح الـ cmd داخل فولدر المشروع ونفّذ هذا الأمر. إذا سألك عن تثبيت `skills`، فاكتب y.

</div>

```bash
npx skills add Hendawy-umami/frontend-testing -a claude-code -a cursor --copy -y
```

<div dir="rtl">

2. اعمل commit للملفات الجديدة، فيجدها كل من يسحب المشروع.
3. افتح جلسة جديدة في Claude Code داخل المشروع واكتب:

</div>

```text
/frontend-testing Certificates
```

<div dir="rtl">

## كيف تستخدمه؟

اكتب <code dir="ltr">/</code> وأول حروف الاسم، ثم اختره من القائمة:

<img src="assets/slash-command.png" alt="قائمة الأوامر في Claude Code يظهر فيها frontend-testing أثناء الكتابة" width="560">

وبعد الاسم اكتب ما تريد اختباره:

| اكتب | ماذا يختبر |
|---|---|
| <code dir="ltr">/frontend-testing المشروع كله</code> | كل الـ features، ويبدأ بالأخطر |
| <code dir="ltr">/frontend-testing Certificates</code> | الـ feature هذه فقط: اختباراتها ونصوصها وصفحاتها. ويمكنك كتابة اسمها بالعربي |
| <code dir="ltr">/frontend-testing التعديلات الحالية</code> | ما غيّرته أنت، والصفحات التي تستخدمه |
| <code dir="ltr">/frontend-testing</code> | يسألك أولًا: المشروع كله، أم feature، أم تعديلاتك؟ |

المشروع الكبير لا ينتهي في مرة واحدة. سيقول لك أي features سيفحصها هذه المرة، والتقرير يوضح ما فُحص وما لم يُفحص، فتكمل منه المرة التالية.

ويمكنك أن تطلب منه أيضًا:

| الطلب | ماذا يفعل |
|---|---|
| راجع الترجمة والصفحات بالعربي | يقارن ملفات اللغات بالكود، ثم يفتح الصفحات بالعربي |
| صفحة الطلبات بتعرض إيه لو السيرفر واقع؟ | يجعل رد السيرفر يفشل، ويعرض عليك الصورة |
| إيه اللي مش متغطي باختبارات؟ | يعطيك أهم الفجوات، خمسًا على الأكثر، مرتبة حسب الخطورة |
| اكتب اختبارات لنموذج الحجز | يكتب الحالات العادية وحالات الحدود والأخطاء، ويثبت أن كل اختبار يكشف الخطأ |
| المشاكل اللي في التقرير القديم اتحلت؟ | يعيد تجربة كل مشكلة، ويكتب ما حُل وما لم يُحل |
| ينفع نعمل deploy؟ | يقول: جاهز، أو غير جاهز مع السبب، أو لا يمكن الحكم بعد |
| اكتب test cases لفريق الاختبار | خطوات ونتائج متوقعة ينفذها شخص بنفسه |
| شغّل الاختبارات تلقائي مع كل pull request | يقترح خطوة CI مناسبة، وينتظر موافقتك قبل إضافتها |

## ماذا يحدث خطوة بخطوة؟

1. **يتعرّف على المشروع.** يقرأ ملاحظاته، ويعرف التقنية والـ features والاختبارات الموجودة وما لا تراه. هذه الخطوة قراءة فقط.
2. **يحدد النطاق.** المشروع كله، أو feature، أو تعديل. ثم يختار أنواع الاختبار حسب الخطورة.
3. **يتأكد من السيرفر.** التطبيق الذي يعمل على جهازك قد يستخدم سيرفر يشترك فيه الجميع.
4. **يشغّل الاختبارات ويراجع النصوص.** ثم يكتب الاختبارات الناقصة بنفس أسلوب المشروع.
5. **يفتح الصفحات.** بكل لغة، وبمقاس الكمبيوتر والموبايل، والسيرفر فارغ أو بطيء أو فاشل. ثم ينظر في صورة كل حالة.
6. **يؤكد كل مشكلة.** الشرح في الأسفل.
7. **يكتب التقرير ويراجعه.** ملف md جديد، ثم ملخص قصير في المحادثة.

## فتح الصفحات

| السؤال | الإجابة |
|---|---|
| هل يجب أن يكون التطبيق شغالًا؟ | نعم. يشغّله Claude، أو يستخدم المفتوح عندك |
| ماذا عن الصفحات التي تحتاج تسجيل دخول؟ | تُفتح نافذة متصفح وتسجل دخولك بنفسك. لا يطلب Claude كلمة السر |
| هل يعمل من غير سيرفر؟ | نعم. يصطنع ردود السيرفر، فيرى كل الحالات ولا يتغير شيء حقيقي |
| هل يمكن أن يغيّر بيانات بالخطأ؟ | الأداة التي تفتح الصفحات توقف أي طلب قد يغيّر البيانات، إلا إذا سمحت أنت |
| ماذا يحتاج؟ | يحتاج Playwright، ومتصفح Chrome أو Edge. إذا لم يكن Playwright في المشروع، يثبته Claude في فولدر مؤقت وليس في مشروعك |

## كيف نتأكد أن المشاكل حقيقية؟

أي اختبار فاشل، أو شاشة شكلها خطأ، هو مجرد شك. لا يدخل التقرير كمشكلة إلا بعد هذه الأسئلة:

| السؤال | إذا كانت الإجابة لا |
|---|---|
| هل تتكرر؟ يعيدها مرتين على الأقل | لا تُكتب كمشكلة |
| هل القاعدة مكتوبة في التصميم أو في مستند أو في الكود أو في كلامك؟ | تصبح سؤالًا للفريق |
| هل الاختبار نفسه سليم، وليس قديمًا؟ | تُكتب في قسم "فشلت وليست مشاكل في المنتج" |
| هل البيئة سليمة؟ نسخة حديثة، وسيرفر يعمل، ودور مناسب | نفس القسم |
| هل السبب من الفرونت، وليس ردًا خطأ من السيرفر؟ | تُكتب في قسم "مشاكل مصدرها الباك إند" |
| هل يستطيع مستخدم أن يصل إليها فعلًا؟ | تُستبعد |
| هل عُرف السبب في الكود؟ | تُكتب، مع توضيح أن السبب غير معروف بعد |

بعد ذلك تقارن أداة صغيرة التقرير بالكود الفعلي: هل كل ملف وسطر وصورة موجود؟ هل الكود المنقول مطابق؟ هل كل مشكلة معها دليلها؟ ثم يعيد Claude تجربة كل مشكلة مرة أخيرة قبل التسليم.

لا توجد طريقة تضمن 100%. لذلك كل مشكلة معها الأمر أو الخطوات التي تعيدها، لتتأكد بنفسك.

## ماذا تجد في التقرير؟

الملف يُحفظ داخل المشروع في فولدر `test-reports`، باسم مثل <code dir="ltr">2026-12-23-orders.md</code>، وصوره في فولدر بنفس الاسم. يُكتب باللغة التي تكلم بها Claude، ولا يُعمل له commit تلقائيًا. وفيه:

- الملخص: النطاق، والبيئة، والمتصفح والمقاسات، وعدد المشاكل، وكم اختبار نجح وفشل.
- المشاكل المؤكدة، الأخطر أولًا.
- المشاكل التي مصدرها الباك إند، وأسئلة للفريق عندما تكون القاعدة غير مكتوبة.
- ما فشل وليس مشكلة في المنتج، وما لم يُختبر ولماذا.
- الاختبارات الجديدة، والأوامر التي شُغّلت.

وهذا شكل المشكلة الواحدة، من مشروع تجريبي:

> **مشكلة 1: الصفحة تقول إنه لا توجد طلبات عندما يفشل تحميلها**
>
> **الخطورة:** عالية، لأن الناس يتصرفون بناءً على شيء غير صحيح.
>
> **أين تظهر:** في صفحة "طلباتي"، بكل اللغات وعلى كل المقاسات.
>
> **ماذا يحدث:** تظهر رسالة خطأ للحظات، وبعد أن تختفي تقول الصفحة "لا توجد طلبات".
>
> **المتوقع:** رسالة ثابتة، ومعها زر لإعادة المحاولة.
>
> **مصدر القاعدة:** `docs/ui-guide.md:14`
>
> **السبب:** في `src/orders/orders.store.ts:48`، الطلب الفاشل يتحول إلى قائمة فارغة.
>
> **الإصلاح المقترح:** حفظ حالة الفشل، وعرض الخطأ مكان القائمة.
>
> **تكرر:** 3 من 3

| عندما يرد السيرفر | عندما يفشل |
|---|---|
| <img src="assets/orders-loaded.png" alt="صفحة تجريبية فيها قائمة من ثلاثة طلبات" width="400"> | <img src="assets/orders-failed.png" alt="نفس الصفحة تقول لا توجد طلبات رغم فشل التحميل" width="400"> |

وبعدها مباشرة: الكود المسبب، والأمر الذي يعيد المشكلة، والناتج.

## ماذا لا يفعل من غير موافقتك؟

- لا يعمل commit أو push.
- لا يرسل أو يحفظ أو يحذف شيئًا على سيرفر يستخدمه غيرك. وعلى production لا يفعل أكثر من فتح الصفحات، وفقط إذا طلبت أنت ذلك.
- لا يضيف مكتبة أو ملف إعدادات أو خطوة CI.
- لا يصلح كود المنتج إذا طلبت اختبارًا فقط.

وهناك أشياء لا يفعلها أبدًا:

- لا يطلب كلمة السر، ولا يحتفظ بتسجيل دخولك بعد انتهاء الاختبار.
- لا يحذف اختبارًا فاشلًا أو يخففه، ولا يقبل صورة جديدة، حتى تظهر النتيجة خضراء.
- لا يقول "نجح" عن شيء لم يشغّله.

**انتبه:** هذه تعليمات يتبعها Claude، وليست قفلًا تقنيًا. الحماية الحقيقية هي الصلاحيات، فاختبر بحساب لا يستطيع أن يسبب ضررًا.

## نجاح كل الاختبارات لا يكفي

معظم اختبارات الفرونت تعمل من غير شاشة حقيقية، فلا ترى أن عنصرين فوق بعضهما أو أن الصفحة العربية مكسورة. وكثير منها يتأكد فقط أن الـ component أُنشئ. وغيرها يستبدل السيرفر والنصوص بأشياء مصطنعة، فيبدو له النص الخطأ سليمًا. لذلك قد تنجح كل الاختبارات والصفحة لا تصلح للاستخدام. الـ skill يعرف ما لا تراه الاختبارات، ثم يفتح الصفحات وينظر.

## أنواع الاختبارات

| النوع | السؤال الذي يجيب عنه | متى نحتاجه |
|---|---|---|
| Static checks | هل الكود سليم قبل تشغيله؟ | مع كل تعديل |
| Unit | هل الدالة أو القاعدة الواحدة تعطي النتيجة الصحيحة وحدها؟ | مع كل حساب أو تاريخ أو قاعدة |
| Component | هل هذا الجزء من الشاشة يعمل في كل حالاته؟ | عند تغيير component |
| Page with a made-up server | ماذا تعرض الصفحة إذا تأخر السيرفر أو رد فارغًا أو فشل؟ | لكل صفحة تحمّل بيانات |
| Contract | هل الواجهة والسيرفر متفقان على شكل البيانات؟ | عند تغيير الـ API |
| End-to-end (E2E) | هل يستطيع المستخدم إكمال المهمة كلها من المتصفح؟ | للمهام الأهم فقط |
| Smoke | هل الأساسيات تعمل بعد الـ deploy؟ | بعد كل deploy |
| Regression | هل كسر التعديل الجديد شيئًا كان يعمل؟ | قبل كل merge |
| Forms | هل النموذج يقبل الصحيح ويرفض الخطأ ولا يضيع ما كُتب؟ | عند تغيير نموذج |
| Routes and permissions | هل يفتح كل رابط للشخص المسموح له فقط؟ | عند إضافة صفحة أو دور |
| Network trouble | ماذا يرى المستخدم إذا انقطع الاتصال؟ | للصفحات التي يبقى فيها الناس طويلًا |
| Languages and RTL | هل كل النصوص مترجمة، والشاشة سليمة بالعربي؟ | عند إضافة نص أو صفحة |
| Screen sizes | هل تعمل على الموبايل كما تعمل على الكمبيوتر؟ | عند تغيير ترتيب الصفحة |
| Visual | هل تغيّر شكل الشاشة من غير قصد؟ | عند تغيير الـ styles المشتركة |
| Accessibility | هل يستطيع الجميع استخدامها، حتى بالكيبورد أو قارئ الشاشة؟ | لكل صفحة جديدة، وقبل الإصدار |
| Other browsers | هل تعمل على المتصفحات التي يستخدمها الناس؟ | قبل الإصدار |
| Speed | هل تفتح وتستجيب بسرعة؟ | للقوائم الكبيرة، وقبل الإطلاق |
| Security in the browser | هل يستطيع شخص تشغيل كود داخل الصفحة أو قراءة ما لا يخصه؟ | عندما يرى الناس نصوصًا كتبها غيرهم |
| Dates and times | هل اليوم صحيح لمستخدم في منطقة زمنية أخرى؟ | لكل تاريخ يُختار أو يُعرض |

## التحديث، وطرق تثبيت أخرى

**للتحديث** نفّذ أمر التثبيت نفسه مرة أخرى، ثم اعمل commit.

**لك وحدك، في كل مشاريعك،** أضف <code dir="ltr">-g</code>:

</div>

```bash
npx skills add Hendawy-umami/frontend-testing -g -a claude-code -a cursor --copy -y
```

<div dir="rtl">

**في تطبيق Claude:** حوّل فولدر `frontend-testing` إلى ملف ZIP، ثم من صفحة Plugins اختر Add ثم Upload plugin. إذا لم يظهر لك الاختيار، فاطلبه من مسؤول حساب الشركة. ([شرح الصفحة](https://support.claude.com/en/articles/17740565-manage-plugins-skills-and-connectors-from-one-plugins-page))

الأدوات في فولدر `scripts` تحتاج Node.js 18 أو أحدث. من غيره يعمل الـ skill أيضًا، لكن Claude يفحص ويراجع بنفسه.

## لكل مشروع ملفه

الـ skill واحد لكل المشاريع. أما ما يخص مشروعًا بعينه، مثل الأوامر والعناوين ومكان حفظ اللغة وحسابات التجربة، فمكانه ملف `TESTING.md` داخل المشروع نفسه. يقرأه Claude أولًا، ويعرض عليك إنشاءه إذا لم يجده. لا تكتب فيه كلمات سر.

## ماذا يوجد في هذا الفولدر؟

| الملف | ما فيه |
|---|---|
| `SKILL.md` | التعليمات الأساسية التي يتبعها Claude |
| `scripts/scan.mjs` | أداة الفحص: تعرض الـ features والاختبارات الموجودة وما لا تراه والأماكن الخطرة، ولا تغيّر شيئًا |
| `scripts/check-translations.mjs` | أداة الترجمة: تقارن ملفات اللغات ببعضها وبالكود، ولا تغيّر شيئًا |
| `scripts/check-pages.mjs` | أداة الصفحات: تفتحها في متصفح حقيقي وتصورها وتكتب ما سيلاحظه المستخدم |
| `scripts/check-report.mjs` | أداة المراجعة: تقارن التقرير بالكود والصور، ولا تغيّر شيئًا |
| `references/looking-at-pages.md` | كيف تُفتح أي صفحة في أي حالة، وما الذي ننظر إليه |
| `references/report.md` | قالب التقرير وطريقة كتابته |
| `references/false-alarms.md` | أشياء تشبه المشاكل وليست مشاكل، وكيف نتأكد منها |
| `references/test-types.md` | تفاصيل كل نوع: متى نستخدمه، والأخطاء الشائعة فيه |
| `references/stacks.md` | أوامر التشغيل لكل تقنية: Angular وReact وVue وNext.js وPlaywright وCypress |
| `references/setup-and-ci.md` | إضافة الاختبارات لمشروع جديد، وتشغيلها في CI |
| `references/manual-testing.md` | حالات اختبار وUAT وتقارير مشاكل لمن يختبر بنفسه |
| `references/project-profile.md` | قالب ملف `TESTING.md` |
| <code dir="ltr">assets/</code> | الصور الموجودة في هذا الدليل |

يمكنك تشغيل الأدوات وحدها:

</div>

```bash
node scripts/scan.mjs path/to/project
node scripts/scan.mjs path/to/project --feature Certificates
node scripts/check-translations.mjs path/to/project
node scripts/check-pages.mjs http://localhost:4200/orders --lang ar
```

<div dir="rtl">

## تحسينه

إذا أخطأ الـ skill أو كتب مشكلة غير حقيقية، فأضف السبب إلى `references/false-alarms.md` وافتح pull request، حتى لا يتكرر الخطأ مع أحد. القاعدة العامة مكانها هنا، وما يخص مشروعًا واحدًا مكانه `TESTING.md` في ذلك المشروع. بعد الـ merge، حدّث كل مشروع بنفس أمر التثبيت.

</div>
