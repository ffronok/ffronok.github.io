# www.ffronok.dev

My personal site, built with [Jekyll](https://jekyllrb.com/) and hosted on GitHub Pages.

## 📍 What do you want to change?

| I want to | Edit this |
|---|---|
| ✍️ [Write an article](#%EF%B8%8F-write-an-article) | a new file in `_posts/` |
| 📄 [Add a job, project, skill or degree](#-add-a-job-to-the-cv) | `_data/cv.yml` |
| 🗺️ [Add a trip](#%EF%B8%8F-add-a-trip) | `_data/travel.yml` |
| 🧠 [Update "Now"](#-update-now) | `_data/now.yml` |
| ✉️ [Change my email or links](#%EF%B8%8F-change-links-and-the-menu) | `_data/links.yml` |
| 🧭 [Change the menu or add a page](#%EF%B8%8F-change-links-and-the-menu) | `_data/navigation.yml`, `_pages/` |
| 🎨 [Create or change a theme](#-create-a-theme) | `_data/themes/` |
| 👋 Change the intro on Home | `index.html` |
| 📝 Change the About text | `_pages/about.md` |
| 🔍 Change the text shown in search results | `description` in `_config.yml`, or at the top of a page |

The box on Home and the search update themselves from the same files. The search finds words in articles, the CV and trips, so there is nothing to set up for a new one.

## 🚀 How to publish a change

1. Open the file on GitHub and select the pencil (✏️ Edit this file)
2. Make your change and select **Commit changes**
3. The site updates in a few minutes. The **Actions** tab shows ✅ when it's live, or ❌ if something is wrong. After an ❌ the site stays as it was

⚠️ **This project is public.** Never add a phone number, home address or other private details, not even for a moment: old versions stay visible.

**Three rules for `.yml` files**
- Use spaces at the start of a line, never tabs, and line things up as in the examples
- Put text in quotes if it contains a colon followed by a space: `"Java: ten years later"`
- Lines starting with `#` are notes and don't show on the site

## ✍️ Write an article

Create a file in `_posts/` named with the date and a short name, such as `2027-01-15-handling-800-calls.md`. This one gets the address `/posts/handling-800-calls/`.

```markdown
---
title: Handling 800 calls at the same time
description: How we built a contact center with Asterisk and Spring Boot.
date: 2027-01-15 09:00:00 +0100
---

Start with one or two sentences on what the reader will learn.

## The problem

Normal text, **bold text** and a [link](https://www.asterisk.org/).

![Diagram of the call flow](/assets/img/handling-800-calls/diagram.png)

{% include comment.html %}
```

- **Description:** one sentence, shown on the Blog page and in search results
- **Contents list:** made from your `##` headings when there are at least two
- **Pictures:** upload them to `assets/img/` first. The text in `[ ]` describes the picture for people who can't see it
- **Comments:** the last line adds the comment box. Leave it out for an article without comments
- **Date:** an article dated in the future stays hidden, and only appears with the first change you publish after that date
- **Don't rename a published file.** Its address would change, and links and comments would be lost

To connect articles into a series, with links to the previous and next part, add them to `_data/series.yml`.

## 📄 Add a job to the CV

In `_data/cv.yml`, add it right below `jobs:`, so the newest comes first:

```yaml
  - role: Senior Backend Engineer
    company: Example GmbH
    dates: January 2028 to present
    projects:
      - name: Example platform
        tools: Java, Spring Boot, PostgreSQL
        points:
          - One thing you built or improved.
          - Another one, with a number if you have it.
```

A job can have several projects: copy the lines from `- name:` down for each one. Skills and education are further down in the same file. For a PDF, open the CV page and select the print button. After adding a job, check that it still fits on 2 pages.

## 🗺️ Add a trip

1. [Open your list of trips](https://github.com/ffronok/ffronok.github.io/edit/main/_data/travel.yml)
2. Add three lines at the top of the list
3. Select **Commit changes**. The site updates itself in a few minutes

```yaml
- city: Prague
  country: Czechia
  year: 2026
```

The site finds the position on the map itself. A place you visited twice gets two entries and one pin. You can also add these lines to a trip:

```yaml
  text: One or two sentences about the trip.
  photo: prague.jpg
```

- **Country:** the English name or the two letters, both from `_data/countries.yml`
- **Photo:** put it in `assets/travel/`, at most 1200 pixels wide
- **Order:** the newest year comes first by itself. Within a year, the order in the file counts, and Home shows the first trip
- **Very small places:** if the site can't find one, add its position, such as `lat: 47.56` and `lon: 13.68`. On [OpenStreetMap](https://www.openstreetmap.org/), right-click the place and select **Show address**. The first number is `lat`, the second is `lon`. Do the same if the pin is at a different place with the same name
- **Drafts:** add `draft: true` to keep a trip off the live site. It's still visible to anyone on GitHub. If every trip is a draft, the Travel page and its menu entry are hidden
- **Mistakes:** if something is wrong, the live site stays as it is. The message under **Actions** on GitHub says what to change

⚠️ **Before you add a photo,** remove the place stored inside it, which can be as exact as a home address. On most phones, sharing a photo has an option to leave the location out. A screenshot of the photo works too. If a photo still has its place, the site doesn't update, but the photo is already public on GitHub, so check first.

⚠️ **Add trips only after you're back,** so the site never shows when you're away.

## 🧠 Update "Now"

In `_data/now.yml`, use as many lines as you like. If you remove them all, the section disappears.

```yaml
- label: Reading
  text: The name of a book
```

## ✉️ Change links and the menu

**Links** are in `_data/links.yml`. They show on the Contact page, at the bottom of every page and in the command box.

```yaml
- name: YouTube
  url: https://www.youtube.com/
  text: youtube.com
```

**A new page** is a file in `_pages/`. For example, `_pages/uses.md` gets the address `/uses/`:

```markdown
---
title: Uses
description: The tools I work with.
---

Your text here.
```

**To show it in the menu**, add it to `_data/navigation.yml`:

```yaml
- name: Uses
  url: /uses/
```

Keep the menu short, so it fits on one line on phones.

## 🎨 Create a theme

Create a file in `_data/themes/`, such as `forest.yml`. It joins the theme menu and the command box by itself.

```yaml
name: Forest
order: 5                       # position in the menu
mode: light                    # light or dark
background: "#f6f8f3"
text: "#16210f"
muted: "#4d5a45"               # dates and less important text
line: "#d3dacb"                # thin lines and borders
accent: "#22662f"              # links and buttons
heading_font: Space Grotesk    # a name from _data/fonts.yml
body_font: Inter
corners: 8px                   # 0px for square corners

# Optional, leave out what you don't need
glow: ["#cfe8c4", "#f3e6b3", "#d5ead0", "#c4e3dc"]   # four soft colors on Home
text_size: 1                   # 1.1 makes all text a little bigger
style: plain                   # plain, terminal or desktop
# background_image: /assets/img/my-picture.jpg
```

- **Colors** are written like `"#22662f"`, in quotes. Any color picker gives you this code
- **Is it easy to read?** Run `ruby tools/check_contrast.rb`. It names any color that is too light or too dark
- **Change a theme:** edit its file
- **Remove a theme:** delete its file. Visitors who used it get the default one
- **Change the default:** edit `default_theme` in `_config.yml`. `dark_theme` is for new visitors whose device is in dark mode, and `print_theme` is for printing. Before you delete a theme, check that none of the three uses it
- **Add a font:** put its `.woff2` file in `assets/fonts/` and add it to `_data/fonts.yml`. Check that its license allows use on websites

## 💻 See changes on your computer first (optional)

You need [Ruby](https://jekyllrb.com/docs/installation/) 3.1 or newer and Git.

```shell
git clone https://github.com/ffronok/ffronok.github.io.git
cd ffronok.github.io
bundle install
bundle exec jekyll serve
```

Then open <http://localhost:4000>. Most changes show after you reload the page. After changing `_config.yml`, stop with Ctrl+C and start again.

## 🚫 Don't delete these

| File | Why |
|---|---|
| `CNAME` | Connects the site to www.ffronok.dev |
| `sw.min.js` | Clears old copies of the previous site from visitors' browsers |
| `_includes/comment.html` | Connects each article to its comments |
| `.github/workflows/jekyll.yml` | Publishes the site |

## 📁 Where things are

| Folder | What's inside |
|---|---|
| `_data/` | Content you change often: CV, links, menu, themes |
| `_posts/` | Articles |
| `_pages/` | Blog, CV, About and Contact |
| `_layouts/`, `_includes/` | How pages are put together |
| `_plugins/` | Contents lists and clickable pictures in articles |
| `assets/` | Styles, fonts, pictures and the command box script |
| `tools/` | The theme check |

## 📜 License

The code is under the [MIT License](LICENSE). Each font's license is in `assets/fonts/`. The city positions in `tools/cities.tsv` come from [GeoNames](https://www.geonames.org) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
