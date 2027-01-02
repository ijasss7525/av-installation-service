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
| Opening: blueprint and model of a hall | `source/plan.js` |
| Expertise page | `site/expertise.html`, `site/css/expertise.css`, `site/js/expertise.js` |
| Service pages (repair, auditorium, conference, CCTV, LED wall, AMC) | `site/projector-repair.html` and the five beside it, `site/css/services.css`; the blue helper on each page is `site/js/services.js` |
| 3D conference room | `source/room.js` |
| 3D hall animation | `source/hall.js` (don't change unless you want a different animation) |
| Keeps the 3D light on slow computers | `source/gpu.js` (add `?3d=small` or `?3d=still` to the address to see it as such a computer does) |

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

**Change some text.** Each part of `site/index.html` starts with a comment such as `===== PRODUCTS =====`.
Find the words and type over them. Write `&amp;` for the & sign.

**Add a question.** Copy one whole `<details> ... </details>` block in the QUESTIONS part and change its words.

**Add a product.** Copy one `<li> ... </li>` in the PRODUCTS part of `site/index.html`. `data-set` is the filter
(conf, screen, sound, led or light). The picture is `site/img/products/name.webp`, square, about 420 x 420. To swap a
3D picture for a real photo, save the photo under the same name. Products that turn under the mouse also have
`name-turn.webp` (seven views side by side); without that file the picture simply stays still.

**Put in your own site photos.** The real photos under the products are in `site/img/rooms/` (4:3, about 640 x 480).
Save yours under the same names, then change the "stock photos" line in `site/index.html`.

**Change the conference screens or the hall screens.** The words are in the CONFERENCE SYSTEM and 3D HALL parts of
`site/index.html`. Each screen is one block; `data-label` is its name in the row at the bottom. The arrows, the swipe
and the row are made by `site/js/site.js`. The 3D rooms themselves are `source/plan.js`, `source/room.js` and `source/hall.js`.
`site/img/conf/wide.webp` and `tall.webp` are the still pictures shown while the 3D room loads.

**Add a service card.** Copy one `<li> ... </li>` in the SERVICES part. Put a new picture in `site/img/` and
change the file name in the card. Upright pictures of about 700 x 900 and under 200 KB work well.

**Change a colour.** The first lines of `site/css/style.css` list every colour once.

**Change the colour of the whole website.** Visitors pick one of five with the Colour button: blue, sage, peach, lavender
or red. The colour a new visitor sees first is set in `site/js/look.js`. Each list of colours is at the top of
`site/css/style.css`; the 3D scenes have the same list in `LOOKS` (`source/room.js`) and `PLANS` (`source/plan.js`), and the hall in `source/hall-look.js`; rebuild
after changing those. The expertise page has its own pictures for each colour in `site/img/expert/`.

**Slides that change by themselves.** After 10 seconds without a movement, the open slide changes. The number is `IDLE_SECONDS` in `site/js/site.js`. The small pause button beside the slide names stops it.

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

## Only for changing the 3D rooms

`site/js/scenes.js` is made from `source/plan.js`, `source/room.js` and `source/hall.js`, so edit those and rebuild it. Install Node.js,
then run `npm install` once and `npm run scenes` after each change. `npm run preview` opens a local preview.
