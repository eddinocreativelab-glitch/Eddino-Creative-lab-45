#!/usr/bin/env python3
"""
EDDINO CREATIVE LAB - UPDATE THE SITE
=====================================
Windows: double-click update-site.bat (in the site folder).
Other systems: python3 tools/build.py

What it does (running it twice changes nothing):
  1. Puts the shared parts (tools/partials: head, header, footer, scripts)
     into every page, so a menu change is made in one place.
  2. Copies the English text from content.js into the pages, so Google and
     visitors without JavaScript see the real text. Visitors with JavaScript
     always see the latest content.js, even if you don't run this.
  3. Applies config.js (email, WhatsApp, social links, Google Analytics ID).
  4. Rebuilds the blog list (blog/posts.js) from blog/posts/*.html,
     and sitemap.xml / robots.txt.
Needs Python 3 (free from python.org). Nothing else to install.
"""
import datetime
import html
import json
import math
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PARTIALS = ROOT / "tools" / "partials"
PAGES = ["index.html", "services.html", "work.html", "about.html",
         "contact.html", "blog/index.html", "privacy.html", "404.html"]
SITEMAP_PAGES = ["index.html", "services.html", "work.html", "about.html",
                 "contact.html", "blog/index.html"]
ARROW = ('<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" '
         'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>')
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}
MONTHS = {
    "en": ["January", "February", "March", "April", "May", "June", "July", "August",
           "September", "October", "November", "December"],
    "fr": ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août",
           "septembre", "octobre", "novembre", "décembre"],
}


def fail(msg):
    print("\n  PROBLEM: " + msg + "\n")
    sys.exit(1)


def read_js_object(path, varname):
    """Reads window.VARNAME = { ... }; from a .js file written as JSON."""
    if not path.exists():
        fail(path.name + " is missing.")
    text = path.read_text(encoding="utf-8")
    m = re.search(r"window\." + varname + r"\s*=\s*", text)
    if not m:
        fail("could not find window." + varname + " in " + path.name)
    body = text[m.end():].strip()
    body = re.sub(r";\s*$", "", body)
    body = re.sub(r"^\s*//.*$", "", body, flags=re.M)          # whole-line // comments
    body = re.sub(r",(\s*[}\]])", r"\1", body)                  # trailing commas
    try:
        return json.loads(body)
    except json.JSONDecodeError as e:
        lines = body.splitlines()
        near = lines[e.lineno - 1].strip() if 0 < e.lineno <= len(lines) else ""
        fail("%s has a typing problem near this line:\n    %s\n  (%s). Check the double quotes and the commas around it."
             % (path.name, near, e.msg))


def lookup(data, key):
    cur = data
    for part in key.split("."):
        if isinstance(cur, list):
            try:
                cur = cur[int(part)]
            except (ValueError, IndexError):
                return None
        elif isinstance(cur, dict):
            cur = cur.get(part)
        else:
            return None
    return cur


def strip_tags(s):
    return re.sub(r"<[^>]*>", "", s)


def attr_escape(s):
    return html.escape(s, quote=True)


def set_attr(tag_text, name, value):
    v = attr_escape(value)
    pat = re.compile(r"(\s" + re.escape(name) + r')="[^"]*"')
    if pat.search(tag_text):
        return pat.sub(lambda m: m.group(1) + '="' + v + '"', tag_text, count=1)
    return re.sub(r"\s*(/?)>$", lambda m: " " + name + '="' + v + '"' + (" /" if m.group(1) else "") + ">",
                  tag_text, count=1)


def find_close(doc, start, tag):
    depth = 1
    pat = re.compile(r"<(/?)" + re.escape(tag) + r"\b[^>]*>", re.I)
    for m in pat.finditer(doc, start):
        if m.group(1):
            depth -= 1
        elif not m.group(0).endswith("/>"):
            depth += 1
        if depth == 0:
            return m.start()
    return None


def has_flag(attrs, name):
    return re.search(r"\s" + re.escape(name) + r'(?=[\s>/=]|$)', attrs) is not None


TAG = re.compile(r"<([a-zA-Z][a-zA-Z0-9-]*)(\s[^<>]*)?>")


def format_date(iso, lang):
    try:
        d = datetime.date.fromisoformat(iso)
    except ValueError:
        return iso
    return "%d %s %d" % (d.day, MONTHS[lang][d.month - 1], d.year)


def bake(doc, en, cfg, post_meta=None):
    """Fills data-i18n / data-i18n-attr / config links with their values."""
    wa = "https://wa.me/" + cfg.get("whatsappNumber", "") if cfg.get("whatsappNumber") else ""
    email = cfg.get("email", "")
    social = cfg.get("social", {}) or {}
    out, pos = [], 0
    for m in TAG.finditer(doc):
        if m.start() < pos:
            continue
        tag = m.group(1).lower()
        attrs = m.group(2) or ""
        original = m.group(0)
        if tag in ("script", "style"):
            end = find_close(doc, m.end(), tag)
            if end is not None:
                out.append(doc[pos:end])
                pos = end
            continue
        new = original
        am = re.search(r'\sdata-i18n-attr="([^"]*)"', attrs)
        if am:
            for pair in am.group(1).split(";"):
                if ":" not in pair:
                    continue
                a, k = pair.split(":", 1)
                v = lookup(en, k.strip())
                if isinstance(v, str):
                    new = set_attr(new, a.strip(), strip_tags(v))
        if has_flag(attrs, "data-wa") and wa:
            new = set_attr(new, "href", wa)
        if has_flag(attrs, "data-mail") and email:
            new = set_attr(new, "href", "mailto:" + email)
        sm = re.search(r'\sdata-social="([^"]+)"', attrs)
        if sm and social.get(sm.group(1)):
            new = set_attr(new, "href", social[sm.group(1)])

        inner = None
        km = re.search(r'\sdata-i18n="([^"]+)"', attrs)
        if km:
            v = lookup(en, km.group(1))
            if isinstance(v, str):
                inner = v
        if has_flag(attrs, "data-wa-text"):
            inner = html.escape(cfg.get("whatsappDisplay", ""))
        if has_flag(attrs, "data-mail-text"):
            inner = html.escape(email)
        pm = re.search(r'\sdata-post-meta="(en|fr)"', attrs)
        if pm and post_meta:
            inner = post_meta(pm.group(1))
        pc = re.search(r'\sdata-post-cat="(en|fr)"', attrs)
        if pc and post_meta:
            inner = post_meta("cat-" + pc.group(1))

        if inner is not None and tag not in VOID and not original.endswith("/>"):
            end = find_close(doc, m.end(), tag)
            if end is not None:
                out.append(doc[pos:m.start()])
                out.append(new)
                out.append(inner)
                pos = end
                continue
        if new != original:
            out.append(doc[pos:m.start()])
            out.append(new)
            pos = m.end()
    out.append(doc[pos:])
    return "".join(out)


def render_partial(name, root, cfg):
    path = PARTIALS / (name + ".html")
    if not path.exists():
        fail("tools/partials/" + name + ".html is missing.")
    s = path.read_text(encoding="utf-8")
    ga = (cfg.get("analyticsId") or "").strip()
    if not re.match(r"^G-[A-Z0-9]+$", ga, re.I):
        s = re.sub(r"<!-- ga -->.*?<!-- /ga -->\n?", "", s, flags=re.S)
    social = cfg.get("social", {}) or {}
    values = {
        "analyticsId": ga,
        "email": cfg.get("email", ""),
        "whatsappNumber": cfg.get("whatsappNumber", ""),
        "whatsappDisplay": cfg.get("whatsappDisplay", ""),
        "instagram": social.get("instagram", ""),
        "facebook": social.get("facebook", ""),
        "linkedin": social.get("linkedin", ""),
    }

    def rep(m):
        key = m.group(1)
        if key == "root":
            return root
        return attr_escape(str(values.get(key, "")))
    return re.sub(r"\{\{(\w+)\}\}", rep, s).strip()


def fill_regions(doc, root, cfg, posts_html=None):
    def rep(m):
        name = m.group(1)
        if name == "posts":
            if posts_html is None:
                return m.group(0)
            return "<!-- @posts -->" + posts_html + "<!-- /@posts -->"
        if name in ("head", "header", "footer", "scripts"):
            return "<!-- @%s -->\n    %s\n    <!-- /@%s -->" % (name, render_partial(name, root, cfg), name)
        return m.group(0)
    return re.sub(r"<!-- @(\w+) -->.*?<!-- /@\1 -->", rep, doc, flags=re.S)


def meta(doc, name):
    m = re.search(r'<meta\s+name="' + re.escape(name) + r'"\s+content="([^"]*)"', doc)
    return html.unescape(m.group(1)).strip() if m else ""


def read_posts():
    posts = []
    folder = ROOT / "blog" / "posts"
    if not folder.exists():
        return posts
    for f in sorted(folder.glob("*.html")):
        if f.name.startswith("_"):
            continue
        doc = f.read_text(encoding="utf-8")
        status = (meta(doc, "status") or "published").lower()
        title = meta(doc, "post-title")
        date = meta(doc, "date")
        if not title or not date:
            print("  ! skipped %s: post-title and date are required" % f.name)
            continue
        en_block = re.search(r'<div class="post-lang" lang="en">(.*?)(<div class="post-lang" lang="fr">|</article>)', doc, re.S)
        words = len(strip_tags(en_block.group(1) if en_block else doc).split())
        posts.append({
            "path": f,
            "file": "blog/posts/" + f.stem,
            "status": status,
            "date": date,
            "minutes": max(1, math.ceil(words / 220)),
            "title": {"en": title, "fr": meta(doc, "post-title-fr") or title},
            "description": {"en": meta(doc, "description"), "fr": meta(doc, "description-fr") or meta(doc, "description")},
            "category": {"en": meta(doc, "category"), "fr": meta(doc, "category-fr") or meta(doc, "category")},
        })
    posts.sort(key=lambda p: p["date"], reverse=True)
    return posts


def posts_list_html(posts, en, root=""):
    """Blog list in the same markup as assets/js/site.js draws it."""
    if not posts:
        return '<div class="glass blog-empty"><p>%s</p></div>' % (lookup(en, "blog.empty") or "")
    more = lookup(en, "blog.readMore") or "Read the article"
    minutes = lookup(en, "blog.minutes") or "min read"
    cards = []
    for i, p in enumerate(posts):
        cat = ('<span class="work-tag">%s</span>' % html.escape(p["category"]["en"])) if p["category"]["en"] else ""
        cards.append(
            '<a class="card glass post-card" href="%s" data-tilt="4" data-reveal data-delay="%.2f">%s<h3>%s</h3><p>%s</p>'
            '<span class="post-meta">%s · %d %s</span><span class="link-arrow">%s %s</span></a>'
            % (html.escape(root + p["file"]), i * 0.08, cat, html.escape(p["title"]["en"]), html.escape(p["description"]["en"]),
               format_date(p["date"], "en"), p["minutes"], html.escape(minutes), html.escape(more), ARROW))
    return "".join(cards)


SITE_RE = r"https://www\.eddinocreativelab\.com/"


def clean_url(v):
    """about.html -> about, index.html -> ./ (addresses without .html)."""
    if re.match(r"^(mailto:|tel:|javascript:|#|data:)", v) or (re.match(r"^[a-z]+:", v) and not re.match(SITE_RE, v)):
        return v
    m = re.match(r"^(.*?)([^/]*)\.html(#.*)?$", v)
    if not m or m.group(1).startswith("assets/") or "/assets/" in m.group(1):
        return v
    prefix, name, frag = m.group(1), m.group(2), m.group(3) or ""
    if name == "index":
        return (prefix or "./") + frag
    return prefix + name + frag


def clean_links(doc):
    return re.sub(r'(\s(?:href|content)=")([^"]*\.html(?:#[^"]*)?)(")', lambda m: m.group(1) + clean_url(m.group(2)) + m.group(3), doc)


def write_if_changed(path, text):
    old = path.read_text(encoding="utf-8") if path.exists() else None
    if old != text:
        path.write_text(text, encoding="utf-8")
        return True
    return False


def main():
    content = read_js_object(ROOT / "content.js", "EDDINO_CONTENT")
    cfg = read_js_object(ROOT / "config.js", "EDDINO_CONFIG")
    en = content.get("en", {})
    site = (cfg.get("siteUrl") or "https://www.eddinocreativelab.com").rstrip("/")
    changed = []

    posts = read_posts()
    published = [p for p in posts if p["status"] != "draft"]

    # Pages at the top of the folder
    for name in PAGES:
        path = ROOT / name
        if not path.exists():
            continue
        doc = path.read_text(encoding="utf-8")
        rm = re.search(r'<html[^>]*\sdata-root="([^"]*)"', doc)
        root = rm.group(1) if rm else ""
        doc = fill_regions(doc, root, cfg, posts_list_html(published, en, root) if name == "blog/index.html" else None)
        doc = clean_links(bake(doc, en, cfg))
        if write_if_changed(path, doc):
            changed.append(name)

    # Blog posts
    for p in posts:
        doc = p["path"].read_text(encoding="utf-8")
        doc = fill_regions(doc, "../../", cfg)

        def post_meta(lang, p=p):
            if lang.startswith("cat-"):
                return html.escape(p["category"][lang[4:]] or "")
            return "%s · %d %s" % (format_date(p["date"], lang), p["minutes"],
                                   html.escape(lookup(content.get(lang, en), "blog.minutes") or "min"))
        doc = bake(doc, en, cfg, post_meta)
        doc = re.sub(r"<title>.*?</title>", lambda m: "<title>%s | Eddino Creative Lab</title>" % html.escape(p["title"]["en"]), doc, count=1, flags=re.S)
        doc = clean_links(doc)
        if write_if_changed(p["path"], doc):
            changed.append(p["file"])

    # Blog list for the browser
    data = [{k: p[k] for k in ("file", "date", "minutes", "title", "description", "category")} for p in published]
    js = ("/* Made by tools/build.py (update-site.bat). Do not edit by hand:\n"
          " * edit the files in blog/posts/ and run update-site.bat again. */\n"
          "window.EDDINO_BLOG_POSTS = " + json.dumps(data, ensure_ascii=False, indent=2) + ";\n")
    if write_if_changed(ROOT / "blog" / "posts.js", js):
        changed.append("blog/posts.js")

    # Sitemap and robots
    today = datetime.date.today().isoformat()
    urls = []
    for name in SITEMAP_PAGES:
        loc = site + "/" + re.sub(r"(^|/)index\.html$", r"\1", name).replace(".html", "")
        urls.append("  <url><loc>%s</loc><lastmod>%s</lastmod></url>" % (loc, today))
    for p in published:
        urls.append("  <url><loc>%s/%s</loc><lastmod>%s</lastmod></url>" % (site, p["file"], p["date"]))
    sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "\n".join(urls) + "\n</urlset>\n"
    old = (ROOT / "sitemap.xml").read_text(encoding="utf-8") if (ROOT / "sitemap.xml").exists() else ""
    if re.sub(r"<lastmod>[^<]*</lastmod>", "", old) != re.sub(r"<lastmod>[^<]*</lastmod>", "", sitemap):
        (ROOT / "sitemap.xml").write_text(sitemap, encoding="utf-8")
        changed.append("sitemap.xml")
    robots = "User-agent: *\nAllow: /\n\nSitemap: %s/sitemap.xml\n" % site
    if write_if_changed(ROOT / "robots.txt", robots):
        changed.append("robots.txt")

    print("\n  Eddino Creative Lab: site updated.")
    print("  %d blog post(s) published, %d draft(s)." % (len(published), len(posts) - len(published)))
    if changed:
        print("  Updated: " + ", ".join(changed))
    else:
        print("  Everything was already up to date.")
    print("")


if __name__ == "__main__":
    main()
