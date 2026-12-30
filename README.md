# Ignatius-Portfolio

Portfolio and blog for Ignatius.

## Environments

| Branch | Environment | Address |
|--------|-------------|---------|
| `main` | Development preview (drafts visible, hidden from search engines) | https://itsigni.com/dev/ |
| `Prod` | Production, the live site | https://itsigni.com/ |

1. Make changes on `main`. The dev preview updates a minute or two after each push.
2. When it's ready to go live, open a pull request from `main` into `Prod` and merge it.
3. The **Deploy site** workflow rebuilds both addresses.

## Domain

The site lives at **itsigni.com**; www.itsigni.com and the old github.io address forward there.

- **Cloudflare** (DNS for itsigni.com): `itsigni.com` and `www` are CNAME records pointing to `workwithignatius-prog.github.io`, with the proxy **on** (orange cloud). Keep it on: the contact form's mail route only works through the proxy. Cloudflare also provides HTTPS; keep **SSL/TLS → Edge Certificates → Always Use HTTPS** on. The MX and TXT records are for email (Zoho, and Resend for no-reply@itsigni.com); leave them alone.
- **GitHub** (this repository's **Settings → Pages**): **Source** is **GitHub Actions** and **Custom domain** is `itsigni.com`. Don't switch the source to "Deploy from a branch": that publishes the raw repository instead of the built site.

## Where things live

| What | Where |
|------|-------|
| All page text: the hero, the intro, the quick chat, About, links | `site/content.js` |
| "The B-sides" (music, film, design, content, calisthenics, gym) | `passions` in `site/content.js`. Each has a `story` for the liner notes; add a `cover` image or a `link` (Spotify, YouTube, Instagram…) to any of them |
| Social links (hero, contact, footer) | `socials` in `site/content.js` |
| "Apps I built" on the home page | `apps` in `site/content.js`; copy a block to add one. Pictures go in `site/assets/apps/` |
| Blog posts | `site/blog/posts/` |
| Images | `site/assets/` (blog images in `site/assets/blog/`) |
| Page layouts | `site/*.html`, shared pieces in `site/_partials/`, the post layout in `site/_layouts/post.html` |
| Styles and scripts | `site/styles.css`, `site/script.js` |
| Favicon (the icon in browser tabs) | `site/assets/favicon.svg` on weekdays; `site/assets/favicon-weekend.svg`, the disco star, on Saturdays and Sundays. A line in `site/_partials/head.html` switches them by the visitor's own day |
| Fonts | `site/assets/fonts/`: Syne, Plus Jakarta Sans and JetBrains Mono, served from the site itself (no Google Fonts request) |
| Link preview card (what WhatsApp, LinkedIn and others show for the main pages) | `site/assets/og-card.jpg`, drawn from `build/og-card.html` (how to redraw it is at the top of that file). A blog post shows its own cover instead |
| What search engines read about you (structured data) | Made by `build/build.mjs` from `site/content.js`: the home page names you and the site, About is your profile page, and each post is marked as a blog post |

Settings at the top of `site/content.js`:

- `calendlyUrl` — where every "Let's talk" button goes. Until it's set, they open the contact page.
- `formEndpoint` — where the contact form sends messages: `/api/contact`, the site's own mail route (see **Contact form** below).
- `formAccessKey` — the [Web3Forms](https://web3forms.com) access key (free, 250 messages a month), the backup when the mail route is down. Web3Forms emails the message to hello@itsigni.com, without the visitor's thank-you. The key is in the Web3Forms dashboard (app.web3forms.com → Forms). With neither setting, the form opens the visitor's email app instead.
- `siteUrl` — the site's address, `https://itsigni.com`. It's used for link previews and the sitemap, and must match the custom domain in GitHub (see **Domain** above).

## Contact form

The contact page's form sends each message to the site's own mail route, **itsigni.com/api/contact**, a small Cloudflare Worker in `worker/`. For every message:

1. You get an email at hello@itsigni.com from **itsigni <no-reply@itsigni.com>**, styled like the site. Replying answers the visitor.
2. The visitor gets a thank-you from the same address, also styled like the site. Replying to it reaches hello@itsigni.com. It never repeats what was typed into the form, so the form can't be used to pass a message on to someone else.
3. The message is saved as a new row in your lead sheet (see **Lead sheet** below).

[Resend](https://resend.com) sends both emails (free: 3,000 a month, up to 100 a day). If the mail route ever fails, the form sends the message through Web3Forms instead, and as a last resort opens the visitor's email app.

| What | Where |
|------|-------|
| Both email designs and their wording | `worker/src/email.js` |
| Checks, spam protection and sending | `worker/src/index.js` |
| Sender, recipient and the pages allowed to send | `[vars]` in `worker/wrangler.toml` |
| The lead sheet's script | `worker/lead-sheet.gs` |
| Tests | `worker/test/` (`node --test worker/test/*.test.mjs`) |

- **Deploying:** a release to `Prod` that changes `worker/` deploys it through the **Deploy contact form** workflow. You can also run that workflow by hand from the **Actions** tab. It needs three repository secrets (**Settings → Secrets and variables → Actions**):
  - `CLOUDFLARE_API_TOKEN`: a Cloudflare API token made from the **Edit Cloudflare Workers** template.
  - `CLOUDFLARE_ACCOUNT_ID`: shown on the itsigni.com overview page in Cloudflare.
  - `RESEND_API_KEY`: a Resend API key with sending access.
  - `LEADS_SHEET_URL` (optional): the lead sheet's web app address. Without it, messages are only emailed.
- **Topics:** the form's topics (`contactTopics` in `site/content.js`) also appear in `TOPICS` in `worker/src/email.js`, which gives each one its colour. Change both together; the dev checks fail if they differ.
- **Spam:** a hidden field catches simple bots, only pages on itsigni.com can send, and each visitor can send 3 messages every 10 minutes.
- **When something goes wrong:** Cloudflare's **Workers & Pages → itsigni-contact → Logs** shows each time Resend turned an email down, and why. Resend's **Emails** page lists everything sent.

## Lead sheet

Every message from the contact form is also saved in a Google Sheet called **itsigni.com leads**, in your Google Drive. Only you can open it.

| Column | What's in it |
|--------|--------------|
| Received | When the message was sent, in India time |
| Name, Email, Topic, Message, Link | What the visitor typed. The email address and web links can be clicked. |
| Status | **New** for each new message. Change it to **Replied** or **Done** as you go. |
| Notes | For your own notes |

You can sort and filter any column, move columns around and add your own. Keep the headers the script looks for (Received, Name, Email, Topic, Message, Link, Status): if one goes missing, the next message adds it back at the end.

The mail route posts each message to a small script inside the sheet (`worker/lead-sheet.gs`), which adds the row. The visitor never waits for it, and if the sheet can't be reached the emails still go out; the Worker's logs say what went wrong (`sheet_error` or `sheet_unreachable`). The script writes whatever a visitor types as plain text, so nothing they send can act as a formula.

**Setting it up (once):**

1. Open the sheet and choose **Extensions → Apps Script**.
2. Click **Untitled project** at the top and name it `itsigni lead sheet`. Delete everything in the editor, paste in the whole of `worker/lead-sheet.gs`, and save (Ctrl+S, or ⌘S on a Mac).
3. In the toolbar, check that **setUp** is picked in the menu next to **Debug**, then click **Run**. Google asks for permission: choose **Review permissions** and your account, then **Advanced → Go to itsigni lead sheet (unsafe)**, tick the box if one is shown, and click **Allow** or **Continue**. ("Unsafe" only means Google hasn't reviewed a script you wrote yourself.) The log at the bottom ends with `Connected to "itsigni.com leads"`.
4. Click **Deploy → New deployment**, click the gear next to **Select type** and choose **Web app**. Set **Execute as** to **Me** and **Who has access** to **Anyone**, then click **Deploy**.
5. Copy the **Web app** URL (it ends in `/exec`). Keep it private: anyone who has it can add rows, though they can't read the sheet.
6. On GitHub, add the URL as a repository secret named `LEADS_SHEET_URL` (**Settings → Secrets and variables → Actions → New repository secret**).
7. Run the **Deploy contact form** workflow (**Actions → Deploy contact form → Run workflow**).

Opening the web app URL in a browser tells you whether the sheet is connected.

- **Changing the script later:** paste in the new version and save, then choose **Deploy → Manage deployments**, click the pencil, set **Version** to **New version** and click **Deploy**. The URL stays the same, so nothing else needs changing. (**New deployment** would make a new URL.)
- **Turning it off:** in Apps Script, choose **Deploy → Manage deployments → Archive**. Messages are still emailed.

## Write a blog post

1. On GitHub, open `site/blog/posts/` and choose **Add file → Create new file**.
2. Name it with the date and a short title: `2026-11-02-latest-beat.md`. The part after the date becomes the address, `itsigni.com/blog/latest-beat`, unless you give the post a `slug` (below).
3. Start the file with this header, then write the post in Markdown below it:

   ```
   ---
   title: Behind my latest beat
   slug: latest-beat
   date: 2026-11-02
   excerpt: One or two sentences shown on the blog cards.
   tags: [Music, Process]
   cover: /assets/blog/latest-beat.jpg
   draft: true
   ---
   ```

   `title` and `date` are required. Everything else is optional:
   - `slug`: the post's short address. `slug: latest-beat` makes it `itsigni.com/blog/latest-beat`. One or two words keeps links easy to share. The address from the file name still works and forwards here, but choose the slug before you share the post: if you change it later, links to the old slug stop working.
   - `excerpt`: the line on the blog cards (otherwise the first paragraph).
   - `tags`: group posts on the blog page.
   - `cover`: a portrait photo sits beside the title; a landscape one runs wide below it.
   - `coverAlt`: what the cover shows, for screen readers.
   - `coverPosition`: which part of the cover to keep when it's cropped, e.g. `50% 30%` keeps the top third.
   - `accent`: the post's colour: `red`, `blue`, `yellow`, `green`, `orange` or `teal`.
   - `order`: for posts with the same date, `1` comes first on the blog page.
   - `draft`: `true` keeps the post off the live site.
4. Commit to `main`. With `draft: true` the post only shows on the dev preview, so you can check it there.
5. To publish, delete the `draft: true` line, commit, then merge `main` into `Prod`.

Photos go in `site/assets/blog/`. Use them at full size: when the site is published, smaller copies are made automatically and each visitor's browser downloads the smallest one that looks sharp on their screen. In a post, the text in quotes after an image becomes its caption: `![A parrot on my shoulder](/assets/blog/bird.jpg "The moment it landed.")`. Put two or three images on lines next to each other to show them side by side; a landscape photo on its own runs wide.

Formatting, in Markdown:

- `## Heading` for a section, `### Smaller heading` for a sub-section.
- `**bold**`, `_italics_` and `[a link](https://example.com)`.
- A line starting with `>` becomes a large pull quote.
- Lists start with `-`, or `1.` for numbered ones.
- To end a post with a "Little things I noticed" card, wrap a heading and a list (keep the empty lines):

  ```
  <aside class="noticed">

  ### Little things I noticed

  - One small thing.
  - Another small thing.

  </aside>
  ```

The posts in `site/blog/posts/` show all of this in use.

## Preview on your computer

Needs [Node.js](https://nodejs.org) 18 or newer:

```
npm run dev
```

Then open http://localhost:8000. Drafts are included.
