# The report

One Markdown file for each run, written so that someone who wasn't there understands every problem and can repeat it.

- [Rules for writing it](#rules-for-writing-it)
- [How serious is it](#how-serious-is-it)
- [Labels](#labels)
- [Template](#template)

## Rules for writing it

- **The title says what happens to a user**, not what the code does: "The page says there are no orders when loading
  fails", not "Missing error handler in OrdersStore".
- **Say where it shows:** the page's address, and the role, language, screen size and browser if they matter. "Everywhere"
  is an answer too.
- **Quote the lines that cause it**, copied from the file as it is now. The first line of the code block names the file and
  the number of the first quoted line. GitHub doesn't show that line to the reader, so name the file and line in "Cause"
  too. A line with only `...` stands for lines you left out.
- **Give one way to repeat it**, ready to paste: a test, a `check-pages.mjs` command, or numbered steps that start from
  opening the page. Then only the part of the output that shows the problem. For a problem that can only be seen, the
  output is what the screen says, in words, and a picture goes with it.
- **Say where the rule is written.** "It should obviously..." is not a source. The design, a requirement, the same thing on
  the other pages, or a WCAG rule is. Without a source it is a question.
- **Suggest a fix in one or two sentences.** Don't apply it unless the user asked.
- Most serious first. One cause, one problem, with the list of pages it shows on.
- Pictures go in a folder with the report's name, next to it, and only those that show a problem. No personal data. Give
  them a width, 600 for a computer and 300 for a phone, so that the text stays easy to follow.
- Numbers come from the output of the commands listed at the end.

## How serious is it

| Level | بالعربي | Meaning |
|---|---|---|
| Critical | حرجة | Users lose their work or see what isn't theirs, something is paid, sent or deleted by mistake, or the app doesn't open |
| High | عالية | A main task can't be finished, or the page says something untrue that people act on |
| Medium | متوسطة | A less common case fails, there is a way around it, or some users can't use a part (Arabic, phone, keyboard) |
| Low | منخفضة | A wrong text, a small layout fault, or an annoyance |

## Labels

The checker looks for these labels, so keep the wording. In an English report use the same parts in the same order, without
the `<div>` lines.

| English | بالعربي |
|---|---|
| Confirmed problems | المشاكل المؤكدة |
| Problem 1: ... | مشكلة 1: ... |
| Seriousness | الخطورة |
| Where it shows | أين تظهر |
| What happens | ماذا يحدث |
| Expected | المتوقع |
| Where the rule is written | مصدر القاعدة |
| Cause (if you don't know it: "not known yet") | السبب (إذا لم تعرفه: "غير معروف بعد") |
| Suggested fix | الإصلاح المقترح |
| Repeated: 3 of 3 | تكرر: 3 من 3 |
| Problems that come from the back end | مشاكل مصدرها الباك إند |
| Questions for the team | أسئلة للفريق |
| Failed, but not a product problem | فشلت وليست مشاكل في المنتج |
| Not tested | لم يُختبر |
| New tests | الاختبارات الجديدة |
| Commands that ran | الأوامر التي شُغّلت |
| Scope | النطاق |
| Features | الـ features |

## Template

The `<div dir="rtl">` lines make Arabic read from right to left. Code blocks stay outside them, with an empty line around
each `<div>`. Inside them:

- Start every line and list item with an Arabic word, or it turns to the left.
- Write code that starts or ends with a sign or a number (a route, a flag, a dated file name, `Loading...`) as
  `<code dir="ltr">/orders/new</code>`, or that part jumps to the wrong end.

Leave out a section that has nothing in it, except "Confirmed problems" and "Not tested".

````markdown
<div dir="rtl">

# تقرير اختبار الواجهة: <الموضوع>

<جملة أو جملتان: هل تعمل؟ وما أهم شيء يجب أن يعرفه القارئ؟>

| الملخص | |
|---|---|
| النطاق | <المشروع كله، أو اسم الـ feature وصفحاتها، أو التعديل> |
| التاريخ | <اليوم والساعة> |
| الكود | <الفرع والـ commit، وهل توجد تعديلات غير محفوظة> |
| البيئة | <عنوان التطبيق، وأي سيرفر خلفه: ردود مصطنعة أو محلي أو مشترك> |
| المتصفح والشاشات | <المتصفح، والمقاسات، واللغات، والأدوار> |
| المشاكل المؤكدة | <العدد> |
| الاختبارات | <كم نجح، وكم فشل، وكم لم يعمل> |

## المشاكل المؤكدة

### مشكلة 1: <ماذا يحدث للمستخدم>

**الخطورة:** <حرجة أو عالية أو متوسطة أو منخفضة، ولماذا>

**أين تظهر:** <الصفحة، والدور واللغة والمقاس إن كان لها أثر>

**ماذا يحدث:** <شرح يفهمه من لم يحضر الاختبار>

**المتوقع:** <ما كان يجب أن يحدث>

**مصدر القاعدة:** <الملف والسطر، أو التصميم، أو المطلب، أو نفس الشيء في الصفحات الأخرى، أو قاعدة WCAG>

**السبب:** في `src/app/orders/orders.store.ts:48`، <لماذا يحدث، بكلام بسيط>

**الإصلاح المقترح:** <ماذا يتغير، وأين>

**تكرر:** <3 من 3>

الدليل بالترتيب: الكود المسبب، ثم ما يعيد المشكلة، ثم الناتج، ثم الصورة.

</div>

```ts src/app/orders/orders.store.ts:48
catchError(() => of([])),
```

```bash run
node "<مسار الـ skill>/scripts/check-pages.mjs" http://localhost:4200/orders --lang ar --answer "app/orders=500"
```

```text output
500 GET /api/app/orders (made up)
```

<img src="2026-12-23-orders/orders-failed-ar.png" alt="صفحة الطلبات تقول لا توجد طلبات رغم فشل التحميل" width="600">

<div dir="rtl">

## الـ features

<في تقرير المشروع كله فقط: كل الـ features، حتى التي لم يصل إليها الدور>

| الـ feature | الاختبارات الموجودة | فُتحت صفحاتها؟ | مشاكل مؤكدة |
|---|---|---|---|
| <الطلبات> | <نجح 41، فشل 1> | <نعم، بالعربي والإنجليزي> | <1> |

## مشاكل مصدرها الباك إند

- <الطلب الذي أُرسل، والرد الذي جاء، ولماذا هو خطأ، وماذا يرى المستخدم بسببه>

## أسئلة للفريق

1. <ما الذي رأيته، وما القاعدة التي لم أجدها مكتوبة، وماذا يترتب على كل إجابة>

## فشلت وليست مشاكل في المنتج

| الاختبار | لماذا فشل | المطلوب |
|---|---|---|
| <اسم الاختبار> | <الاختبار قديم، أو البيئة ناقصة> | <تحديث الاختبار، أو إعداد ناقص> |

## لم يُختبر

- <ماذا، ولماذا، وما الخطر>

## الاختبارات الجديدة

- الملف <المسار>: <ماذا يفحص، وهل هو ناجح أم سيبقى فاشلًا حتى تُحل المشكلة>

## الأوامر التي شُغّلت

</div>

```bash
<الأوامر بالترتيب>
```
````
