# How to edit the website

The website is plain HTML, CSS and JavaScript. Any text editor works; VS Code is a good free one.
**Upload only the `site` folder to your hosting.** The other folders are for you.

## Where things are

| What you want to change | File |
| --- | --- |
| Business name, phone, WhatsApp, email, address, hours | `site/contact.js` |
| Any words on the page | `site/index.html` |
| Colours, sizes, spacing | `site/css/style.css` |
| Pictures | `site/img/` |
| Menu, card slider, enquiry form | `site/js/site.js` (rarely needed) |
| 3D hall animation | `source/hall.js` (don't change unless you want a different animation) |

## Everyday changes

1. Make a copy of the whole folder first, so you can always go back.
2. Change the file and save it.
3. Double-click `site/index.html` to see it in your browser. Refresh after each change.
4. When you are happy, upload the `site` folder to your hosting again.

**Add your contact details.** Open `site/contact.js` and type between the quotes, for example
`whatsapp: "98765 43210",`. The call and WhatsApp links appear by themselves. An empty line stays hidden.

**Make the enquiry form send to your email.** Create a free access key at https://web3forms.com with
the email address that should receive enquiries. The key arrives in that inbox. Paste it into
`formKey: "",` in `site/contact.js`. Visitors then send without leaving the page. The key is allowed
to be public. While `formKey` is empty, the form opens the visitor's WhatsApp or email app instead.
In the Web3Forms settings, choose how long they keep copies of enquiries.

**Change some text.** Each part of `site/index.html` starts with a comment such as `===== AREAS =====`.
Find the words and type over them. Write `&amp;` for the & sign.

**Add a question.** Copy one whole `<details> ... </details>` block in the QUESTIONS part and change its words.

**Add a service card.** Copy one `<li> ... </li>` in the SERVICES part. Put a new picture in `site/img/` and
change the file name in the card. Upright pictures of about 700 x 900 and under 200 KB work well.

**Change a colour.** The first lines of `site/css/style.css` list every colour once.

**Add a section.** Copy a whole `<section class="band" id="..."> ... </section>`, give it a new `id`, and add a
link to it in the menu. The menu links appear twice, once for computers and once for phones.

**Add real reviews.** Follow the steps at the top of `later/reviews.html`.

## The second design: the room switches on

`site/room/` is a complete second website, online at `/room/` beside the first one. It uses the same
`site/contact.js`, so your phone numbers, business name and form key are changed once for both.
Its words are in `site/room/index.html`, its colours in `site/room/style.css`, and its form in `site/room/form.js`.
The pictures in `site/room/light/` belong together, so leave them as they are.
To look at it on your computer, use `npm run preview` and open `/room/`; double-clicking the file is not enough.

## When you know the web address

In `site/index.html`, find `og:image` and change `img/share.jpg` to the full address, for example
`https://yourname.in/img/share.jpg`. WhatsApp then shows a picture when you share the link.

## Only for changing the 3D hall

`site/js/hall.js` is made from `source/hall.js`, so edit the source and rebuild it. Install Node.js, then run
`npm install` once and `npm run hall` after each change. `npm run preview` opens a local preview.
