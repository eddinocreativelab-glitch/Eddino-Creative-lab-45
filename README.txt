EDDINO CREATIVE LAB - WEBSITE 2026
==================================

HOW TO OPEN
-----------
Double-click index.html. No install, no internet needed (fonts and 3D models are
inside the folder). The EN / FR switch and the light / dark switch are in the top
bar. Visitors whose browser is in French get the French version automatically,
and the site remembers their choices.

WHAT THE SITE SAYS
------------------
Eddino Creative Lab is presented as a digital studio for creative direction,
online presence management and e-commerce: one team that sets the creative
direction, creates the content, manages social media and ads, and improves the
website or e-shop. The offer is shown as growth goals (be seen, a memorable
image, trust and community, sales, ads, loyalty) instead of a list of separate
services, and every page leads to one action: get a free audit.
AI is only mentioned once, in the questions ("Do you use AI? Sometimes, as a
tool..."). The brand film is presented as made by hand.

WHAT THE DESIGN IS
------------------
The look and the animations of the previous site, rebuilt so it runs smoothly:
  - Same style: glass cards, DM Serif + Poppins, tape labels, blobs, the cursor
    with "Eddino Martino", tilt on cards, magnetic buttons, water ripples on
    click, titles that rise in word by word, smooth page transitions,
    dark mode.
  - Same 3D: the purple "e" logo (moves to a different place on each page,
    reacts to the mouse, bounces when clicked), the 3D pencil, the 3D play
    button (spins on hover), the purple and gold spheres.

Why it no longer lags:
  - The 3D models are 8 to 10 times lighter (logo 1.5 MB -> 92 KB,
    pencil 283 KB -> 65 KB) and load only after the page is ready.
  - The 3D draws only when something moves, slows down when idle, and stops
    when you scroll away from the top of the page (the logo fades out).
  - Phones get still pictures of the 3D objects instead of the live 3D, so
    they stay fast and the battery is spared.
  - The heavy effects (blur behind every card, full-page grain blending, the
    water simulation running all the time) were replaced by lighter versions
    that look the same.
  - Real separate pages (better for Google). Old links like
    eddinocreativelab.com/#/about still land on the right page.

THE PAGES
---------
index.html        Home (the reality online and our answer, growth goals, how it
                  works, brand film, what changes, growth plan, questions)
approach.html     Approach (the 4-step system, what you get every month, ways to
                  work together, where we work, how we start, questions)
services.html     Only sends old /services links to the Approach page
work.html         Work (brand film, what we create and manage, frames from the
                  film, projects, request examples)
about.html        About (story, founder, values, note)
contact.html      Contact (form, WhatsApp, email, next steps)
blog/index.html   Blog list (address /blog/), articles in blog/posts/
privacy.html      Privacy page
404.html          "Page not found" (used by most web hosts automatically)

ADDRESSES WITHOUT .html
-----------------------
Online, pages have clean addresses: eddinocreativelab.com/about, /approach,
/work, /contact, /blog/ and /blog/posts/article-name. Old addresses ending in
.html still open and switch to the clean one.
This works on GitHub Pages and Netlify by itself; .htaccess (Apache hosts such
as cPanel or Hostinger) and vercel.json (Vercel) do it on those hosts.
When you open the site from the folder, the links add .html by themselves.

WHERE TO CHANGE THINGS
----------------------
All the text, English and French ......... content.js
  Each page has its own block: "home", "approach", "work", "about", "contact",
  "blog", "lab" (the growth plan on the home page), "nav", "footer", "common".
  Change the words between the double quotes only. Keep the quotes and commas.
  Small tags you may see in the text:
    <em>..</em>      purple italic words in titles
    <br>             a line break
  Save, then refresh the browser: the change is there.

Email, WhatsApp, social links, form, Analytics ... config.js

Colours, fonts, sizes ...................... assets/css/site.css
  The colours are at the very top (":root"): purple, gold, teal, ink, paper.
  Change one value and it changes everywhere. The dark mode colours are at
  the bottom of the file.

Menu and footer ............................ tools/partials/header.html and footer.html
  (then run update-site.bat so every page gets the new menu)

Pictures ................................... assets/img/
The brand film ............................. assets/media/brand-film.mp4 (computer)
                                             assets/media/brand-film-small.mp4 (phones)
  To replace the film: export a vertical 9:16 MP4 (H.264 + AAC), keep it under
  about 3 MB, and use the same file names. The first frame is shown before it
  plays: assets/img/film-poster.webp.

ADDING PROJECTS TO THE WORK PAGE
--------------------------------
content.js > work > projects (in "en" and in "fr"). Each project looks like:
  {
    "title": "Project name",
    "type": "Video ad",
    "image": "assets/img/work/my-project.webp",
    "alt": "Short description of the picture",
    "link": ""
  }
Put the picture in assets/img/work/ (square pictures look best, 800 x 800,
WebP or JPG under 150 KB). "link" can be a page, a video or "" for no link.
If the list is empty, the "Selected projects" part hides itself.

BLOG
----
Each article is one file in blog/posts/, with the English and French versions
inside the same file.
To add an article:
  1. Copy blog/_template.html into blog/posts/ and rename it,
     for example blog/posts/why-brand-consistency-matters.html
  2. Fill in the lines marked REQUIRED at the top (titles, summaries, date).
  3. Write the article in the English block and in the French block.
  4. Set status to "published" and double-click update-site.bat.
The article appears on the Blog page (newest first) and in the sitemap.

UPDATE-SITE.BAT (run it after some changes)
-------------------------------------------
Double-click it after you:
  - add, change or delete a blog article,
  - change the menu or footer in tools/partials/,
  - change the Analytics ID, email or WhatsApp in config.js,
  - change text in content.js (optional: visitors already see it, this copies
    the English text into the pages for Google).
It needs Python 3 (free, python.org; tick "Add python.exe to PATH" when you install).
Running it twice is safe: it only changes what needs changing.

THE 3D (only if you change the 3D itself)
-----------------------------------------
assets/js/scene3d.js ........ the 3D engine (three.js), already built
assets/3d/logo-model.js ..... the "e" logo model
assets/3d/pencil-model.js ... the pencil model
assets/img/logo-3d.webp, pencil-3d.webp, play-3d.webp ... the pictures phones see
The source is in tools/3d/ (scene3d.src.js: lights, colours, where the logo sits
on each page). To rebuild scene3d.js after changing it, in a terminal inside
tools/3d/:
  npm install three@0.188.0 esbuild
  npx esbuild entry.js --bundle --minify --format=iife --target=es2019 --outfile=../../assets/js/scene3d.js

CONTACT FORM
------------
Messages go to Formspree (form xkjjvdwp), the same as before, and arrive in the
inbox linked to that Formspree account. Each message includes the name, email,
website or e-shop link, the goals ticked, the message and the visitor's language.
Note: the form sends only when the site is online (not when opened from the folder).

GOOGLE ANALYTICS
----------------
The tag G-WNPLGX0RPK is on every page (same as the old site). It also records:
start-a-project clicks, WhatsApp, email and social clicks, contact form messages
("generate_lead"), growth plan use, language and theme switches, and sound turned
on in the film.

PUBLISHING
----------
Upload the whole folder to the web host (or push it to the GitHub repository),
replacing the old files. The old engine files (app.js, model.js, pencil-model.js,
orb.js, cursor-squish.js, logo-float.js, pages.js, custom.css, app.css,
contact-form.js, analytics.js) are no longer used and can be deleted from the host.
After publishing, submit https://www.eddinocreativelab.com/sitemap.xml in
Google Search Console.

TO REVIEW BEFORE PUBLISHING
---------------------------
Some text was written for the studio and should be checked by Eddino:
  - Ads: the site says you can create and run Meta and TikTok campaigns
    (home > faq, approach > where). Keep it only if you offer ad management.
  - Timings: "your plan within a few days", "first content within one to two
    weeks" (home > faq) and "Launch or rebrand ... ready in a few weeks"
    (approach > ways).
  - The free audit: every button offers one. Make sure you can answer the
    requests that come in.
  - "So far: dozens of brands and creators, thousands of projects delivered"
    (home > change > facts, and about > body) - keep only if it is accurate.
  - The founder note (content.js > about > note) - it speaks in your name, and
    calls you a creative director (about > lead).
  - The 3 blog articles (blog/posts/).
  - Add real client projects to the Work page when you can (see above).
