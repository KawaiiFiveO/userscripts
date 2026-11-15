// ==UserScript==
// @name         Improved Reddit Layout
// @namespace    https://github.com/KawaiiFiveO/userscripts
// @version      1.3
// @description  Old reddit look for logged-out new reddit, with real pagination, a rebuilt comment tree and dark mode.
// @author       OneHalf
// @license      0BSD
// @match        https://www.reddit.com/*
// @match        https://reddit.com/*
// @match        https://sh.reddit.com/*
// @grant        none
// @run-at       document-start
// @noframes
// ==/UserScript==

(function () {
    'use strict';

    const RFIX_CSS = `
    /* palette, light is old reddit, dark is res-night style */
    :root.rfix {
      --rfix-bg: #ffffff;
      --rfix-fg: #222222;
      --rfix-muted: #888888;
      --rfix-link: #0000ff;
      --rfix-visited: #551a8b;
      --rfix-sticky: #228822;
      --rfix-header-bg: #cee3f8;
      --rfix-header-border: #5f99cf;
      --rfix-tab-bg: #eff7ff;
      --rfix-tab-sel: #ff4500;
      --rfix-border: #e5e5e5;
      --rfix-rank: #c6c6c6;
      --rfix-score: #646464;
      --rfix-flair-bg: #f5f5f5;
      --rfix-flair-border: #dddddd;
      --rfix-thumb-bg: #f0f0f0;
      --rfix-button: #888888;
      --rfix-tagline-link: #336699;
      --rfix-nav-bg: #eeeeee;
      --rfix-nsfw: #d10023;
      color-scheme: light;
    }

    @media (prefers-color-scheme: dark) {
      :root.rfix:not([data-rfix-theme="light"]) {
        --rfix-bg: #191919;
        --rfix-fg: #dddddd;
        --rfix-muted: #8a8a8a;
        --rfix-link: #8cb3d9;
        --rfix-visited: #a78bcb;
        --rfix-sticky: #5fbf5f;
        --rfix-header-bg: #262626;
        --rfix-header-border: #3a3a3a;
        --rfix-tab-bg: #2d2d2d;
        --rfix-tab-sel: #ff8b60;
        --rfix-border: #333333;
        --rfix-rank: #5c5c5c;
        --rfix-score: #9a9a9a;
        --rfix-flair-bg: #2b2b2b;
        --rfix-flair-border: #444444;
        --rfix-thumb-bg: #2a2a2a;
        --rfix-button: #9a9a9a;
        --rfix-tagline-link: #6a98c9;
        --rfix-nav-bg: #2a2a2a;
        --rfix-nsfw: #ff5c7a;
        color-scheme: dark;
      }
    }

    :root.rfix[data-rfix-theme="dark"] {
      --rfix-bg: #191919;
      --rfix-fg: #dddddd;
      --rfix-muted: #8a8a8a;
      --rfix-link: #8cb3d9;
      --rfix-visited: #a78bcb;
      --rfix-sticky: #5fbf5f;
      --rfix-header-bg: #262626;
      --rfix-header-border: #3a3a3a;
      --rfix-tab-bg: #2d2d2d;
      --rfix-tab-sel: #ff8b60;
      --rfix-border: #333333;
      --rfix-rank: #5c5c5c;
      --rfix-score: #9a9a9a;
      --rfix-flair-bg: #2b2b2b;
      --rfix-flair-border: #444444;
      --rfix-thumb-bg: #2a2a2a;
      --rfix-button: #9a9a9a;
      --rfix-tagline-link: #6a98c9;
      --rfix-nav-bg: #2a2a2a;
      --rfix-nsfw: #ff5c7a;
      color-scheme: dark;
    }

    /* reddit design tokens inherit into shadow dom, so remapping them recolors native parts */
    :root.rfix,
    :root.rfix .theme-light,
    :root.rfix .theme-dark {
      --color-neutral-background: var(--rfix-bg) !important;
      --color-neutral-background-weak: var(--rfix-bg) !important;
      --color-neutral-background-strong: var(--rfix-thumb-bg) !important;
      --color-neutral-background-hover: var(--rfix-nav-bg) !important;
      --color-neutral-background-selected: var(--rfix-nav-bg) !important;
      --color-neutral-background-container: var(--rfix-bg) !important;
      --color-neutral-content: var(--rfix-fg) !important;
      --color-neutral-content-strong: var(--rfix-fg) !important;
      --color-neutral-content-weak: var(--rfix-muted) !important;
      --color-neutral-border: var(--rfix-border) !important;
      --color-neutral-border-weak: var(--rfix-border) !important;
      --color-secondary-background: var(--rfix-nav-bg) !important;
      --color-secondary-plain: var(--rfix-tagline-link) !important;
      --color-secondary-weak: var(--rfix-muted) !important;
      --shreddit-content-background: var(--rfix-bg) !important;
    }

    html.rfix,
    html.rfix body {
      background: var(--rfix-bg) !important;
      color: var(--rfix-fg) !important;
    }

    /* junk on every page, best-effort since reddit renames things */
    html.rfix shreddit-ad-post,
    html.rfix shreddit-comments-page-ad,
    html.rfix shreddit-sidebar-ad,
    html.rfix [slot="ad"],
    html.rfix #xpromo-bottom-sheet,
    html.rfix xpromo-app-selector,
    html.rfix xpromo-nsfw-blocking-container,
    html.rfix shreddit-async-loader[bundlename*="xpromo"],
    html.rfix shreddit-async-loader[bundlename*="signup"],
    html.rfix shreddit-async-loader[bundlename*="login"],
    html.rfix auth-flow-modal,
    html.rfix shreddit-experience-tree,
    html.rfix games-section-badge-controller,
    html.rfix #credential_picker_container,
    html.rfix #credential_picker_iframe,
    html.rfix iframe[src*="accounts.google.com"],
    html.rfix comment-composer-host,
    html.rfix shreddit-async-loader[bundlename*="comment_composer"] {
      display: none !important;
    }

    /* listing: native app hidden, our page shown */
    html.rfix-listing body > *:not(#rfix-root) {
      display: none !important;
    }

    /* post page: native app stays laid out but invisible so its loaders can still fire */
    html.rfix-post body > *:not(#rfix-root) {
      position: absolute !important;
      top: 0 !important;
      left: 0 !important;
      width: 100% !important;
      height: 0 !important;
      overflow: hidden !important;
      visibility: hidden !important;
      opacity: 0 !important;
      pointer-events: none !important;
    }

    /* reddit marks some fixed panels visible, which beats inherited visibility, so kill clicks everywhere too */
    html.rfix-post body > *:not(#rfix-root) * {
      pointer-events: none !important;
    }

    /* lazy loaders stay parked until we kick one into the viewport */
    html.rfix-post faceplate-partial[loading="lazy"]:not(.rfix-kick) {
      display: none !important;
    }

    html.rfix-post .rfix-kick {
      display: block !important;
      position: fixed !important;
      top: 0 !important;
      left: 0 !important;
      width: 1px !important;
      height: 1px !important;
    }

    /* our header */
    #rfix-root {
      font: 13px/1.3 verdana, arial, helvetica, sans-serif;
      color: var(--rfix-fg);
    }

    #rfix-header {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      gap: 4px 10px;
      min-height: 38px;
      padding: 4px 8px 0;
      background: var(--rfix-header-bg);
      border-bottom: 1px solid var(--rfix-header-border);
    }

    #rfix-root a {
      text-decoration: none;
    }

    #rfix-root a:hover {
      text-decoration: underline;
    }

    .rfix-logo {
      padding-bottom: 5px;
      font: bold 22px/1 verdana, arial, sans-serif;
      letter-spacing: -1px;
      color: var(--rfix-fg) !important;
    }

    .rfix-subname {
      padding-bottom: 4px;
      font-weight: bold;
      font-size: 15px;
      color: var(--rfix-fg) !important;
    }

    .rfix-tabs {
      display: flex;
      gap: 2px;
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .rfix-tabs a {
      display: block;
      padding: 2px 6px;
      font-weight: bold;
      color: var(--rfix-tagline-link) !important;
      background: var(--rfix-tab-bg);
      border: 1px solid var(--rfix-header-border);
      border-bottom: none;
    }

    .rfix-tabs .rfix-sel a {
      position: relative;
      top: 1px;
      color: var(--rfix-tab-sel) !important;
      background: var(--rfix-bg);
    }

    .rfix-header-right {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-left: auto;
      padding-bottom: 5px;
    }

    .rfix-search input {
      width: 180px;
      max-width: 40vw;
      padding: 2px 4px;
      font: 12px verdana, arial, sans-serif;
      color: var(--rfix-fg);
      background: var(--rfix-bg);
      border: 1px solid var(--rfix-header-border);
    }

    .rfix-theme-btn {
      font-size: 11px;
      color: var(--rfix-tagline-link) !important;
    }

    .rfix-timebar {
      padding: 6px 12px 0;
      font-size: 11px;
      color: var(--rfix-muted);
    }

    .rfix-timebar a {
      color: var(--rfix-tagline-link);
    }

    .rfix-timebar a.rfix-sel {
      color: var(--rfix-tab-sel);
      font-weight: bold;
    }

    /* listing rows */
    #rfix-content {
      padding: 10px 12px;
    }

    .rfix-thing {
      display: flex;
      align-items: flex-start;
      gap: 6px;
      margin-bottom: 9px;
    }

    .rfix-rank {
      flex: none;
      width: 2.2em;
      margin-top: 15px;
      text-align: right;
      font-size: 15px;
      color: var(--rfix-rank);
    }

    .rfix-mid {
      flex: none;
      width: 4.5ch;
      text-align: center;
    }

    .rfix-arrow {
      width: 0;
      height: 0;
      margin: 3px auto;
      border-left: 7px solid transparent;
      border-right: 7px solid transparent;
    }

    .rfix-up {
      border-bottom: 9px solid var(--rfix-rank);
    }

    .rfix-down {
      border-top: 9px solid var(--rfix-rank);
    }

    .rfix-score {
      font-weight: bold;
      font-size: 13px;
      color: var(--rfix-score);
    }

    .rfix-thumb {
      flex: none;
      width: 70px;
      max-height: 70px;
      overflow: hidden;
    }

    .rfix-thumb img {
      display: block;
      width: 70px;
      height: auto;
      max-height: 70px;
      object-fit: cover;
    }

    .rfix-thumb-text {
      display: flex;
      align-items: center;
      justify-content: center;
      height: 50px;
      font-size: 11px;
      color: var(--rfix-muted) !important;
      background: var(--rfix-thumb-bg);
    }

    .rfix-entry {
      min-width: 0;
    }

    .rfix-title {
      margin: 0 0 1px;
      font-size: 16px;
      overflow-wrap: anywhere;
    }

    .rfix-title a {
      color: var(--rfix-link) !important;
    }

    .rfix-title a:visited {
      color: var(--rfix-visited) !important;
    }

    .rfix-stickied .rfix-title a {
      color: var(--rfix-sticky) !important;
      font-weight: bold;
    }

    .rfix-domain {
      font-size: 10px;
      color: var(--rfix-muted);
    }

    .rfix-flair {
      display: inline-block;
      margin-right: 5px;
      padding: 0 3px;
      font-size: 10px;
      color: var(--rfix-fg);
      background: var(--rfix-flair-bg);
      border: 1px solid var(--rfix-flair-border);
      border-radius: 2px;
      vertical-align: 2px;
    }

    .rfix-tagline {
      font-size: 10px;
      color: var(--rfix-muted);
    }

    .rfix-tagline a {
      color: var(--rfix-tagline-link) !important;
    }

    .rfix-expando-btn {
      width: 16px;
      height: 16px;
      margin-right: 5px;
      padding: 0;
      font: bold 12px/14px verdana, arial, sans-serif;
      color: var(--rfix-muted);
      background: var(--rfix-thumb-bg);
      border: 1px solid var(--rfix-border);
      cursor: pointer;
      vertical-align: middle;
    }

    .rfix-buttons {
      display: flex;
      gap: 8px;
      margin: 2px 0 0;
      padding: 0;
      list-style: none;
      font-size: 10px;
      font-weight: bold;
    }

    .rfix-buttons a {
      color: var(--rfix-button) !important;
    }

    .rfix-tag-nsfw,
    .rfix-tag-spoiler {
      padding: 0 2px;
      color: var(--rfix-nsfw);
      border: 1px solid var(--rfix-nsfw);
      border-radius: 2px;
    }

    .rfix-tag-spoiler {
      color: var(--rfix-muted);
      border-color: var(--rfix-muted);
    }

    .rfix-expando img {
      display: block;
      max-width: min(100%, 700px);
      max-height: 80vh;
      margin-top: 5px;
    }

    .rfix-nav {
      margin: 14px 0 24px 2.4em;
      font-size: 13px;
      color: var(--rfix-muted);
    }

    .rfix-nav a {
      padding: 1px 5px;
      font-weight: bold;
      color: var(--rfix-tagline-link) !important;
      background: var(--rfix-nav-bg);
      border: 1px solid var(--rfix-border);
      border-radius: 3px;
    }

    .rfix-notice {
      margin: 10px 0;
      color: var(--rfix-muted);
    }

    @media (max-width: 600px) {
      .rfix-rank {
        display: none;
      }

      .rfix-thumb {
        width: 50px;
      }

      .rfix-thumb img {
        width: 50px;
      }

      .rfix-search input {
        width: 120px;
      }
    }

    /* post page */
    .rfix-usertext {
      margin: 6px 0 10px calc(4.5ch + 82px);
      padding: 5px 10px;
      background: var(--rfix-flair-bg);
      border: 1px solid var(--rfix-flair-border);
      border-radius: 7px;
    }

    .rfix-media {
      margin: 6px 0 10px calc(4.5ch + 82px);
    }

    .rfix-media img {
      display: block;
      max-width: 100%;
      max-height: 85vh;
      margin-bottom: 6px;
    }

    .rfix-chead {
      margin: 16px 0 6px;
      padding-bottom: 4px;
      border-bottom: 1px dotted var(--rfix-border);
    }

    .rfix-ccount {
      font-size: 16px;
      font-weight: bold;
    }

    .rfix-csort {
      font-size: 10px;
      color: var(--rfix-muted);
    }

    .rfix-csort a {
      color: var(--rfix-tagline-link) !important;
    }

    .rfix-csort a.rfix-sel {
      color: var(--rfix-tab-sel) !important;
      font-weight: bold;
    }

    /* comments */
    .rfix-comment {
      margin-top: 8px;
    }

    .rfix-children > .rfix-comment,
    .rfix-children > .rfix-more {
      margin-left: 15px;
      padding-left: 10px;
      border-left: 1px solid var(--rfix-border);
    }

    .rfix-ctag {
      margin: 0;
      font-size: 10px;
      color: var(--rfix-muted);
    }

    .rfix-toggle {
      color: var(--rfix-muted) !important;
    }

    .rfix-author {
      font-weight: bold;
      color: var(--rfix-tagline-link) !important;
    }

    .rfix-author.rfix-op {
      padding: 0 2px;
      color: #ffffff !important;
      background: #0055df;
      border-radius: 3px;
    }

    .rfix-author.rfix-gone {
      font-weight: normal;
      color: var(--rfix-muted) !important;
    }

    .rfix-cscore {
      color: var(--rfix-score);
    }

    .rfix-cbody {
      font-size: 14px;
      line-height: 1.4;
      overflow-wrap: anywhere;
    }

    /* cloned reddit markup carries its own classes, so flatten them */
    .rfix-cbody * {
      font-family: inherit !important;
      font-size: inherit !important;
      color: inherit;
      background: none !important;
    }

    .rfix-cbody p {
      margin: 5px 0;
    }

    .rfix-cbody a {
      color: var(--rfix-link) !important;
    }

    .rfix-cbody blockquote {
      margin: 4px 0;
      padding: 0 8px;
      color: var(--rfix-muted);
      border-left: 2px solid var(--rfix-flair-border);
    }

    .rfix-cbody pre,
    .rfix-cbody code {
      font-family: monospace !important;
      background: var(--rfix-thumb-bg) !important;
    }

    .rfix-cbody img {
      max-width: min(100%, 500px);
    }

    .rfix-cbuttons {
      margin: 0 0 2px;
      padding: 0;
      list-style: none;
      font-size: 10px;
      font-weight: bold;
    }

    .rfix-cbuttons a {
      color: var(--rfix-button) !important;
    }

    .rfix-collapsed > .rfix-cbody,
    .rfix-collapsed > .rfix-cbuttons,
    .rfix-collapsed > .rfix-children {
      display: none;
    }

    .rfix-collapsed > .rfix-ctag {
      font-style: italic;
    }

    .rfix-more {
      margin: 6px 0 0;
      font-size: 10px;
      font-weight: bold;
    }

    .rfix-more a {
      color: var(--rfix-tagline-link) !important;
    }

    @media (max-width: 600px) {
      .rfix-usertext,
      .rfix-media {
        margin-left: 0;
      }

      .rfix-children > .rfix-comment,
      .rfix-children > .rfix-more {
        margin-left: 4px;
        padding-left: 6px;
      }
    }
`;


    const SORTS = ['hot', 'new', 'top', 'rising', 'controversial'];
    const TIME_RANGES = [
        ['hour', 'past hour'],
        ['day', 'past 24 hours'],
        ['week', 'past week'],
        ['month', 'past month'],
        ['year', 'past year'],
        ['all', 'all time'],
    ];
    const THEMES = ['auto', 'dark', 'light'];
    const THEME_KEY = 'rfix_theme';
    const LISTING_RE = /^\/(?:r\/([^/]+)\/?)?(?:(hot|new|top|rising|controversial|best)\/?)?$/;
    const POST_RE = /^\/r\/([^/]+)\/comments\//;
    const IMAGE_RE = /\.(jpe?g|png|gif|webp)(\?|$)/i;
    const POLL_MS = 200;
    const POLL_MAX = 50;
    const PAGE_SIZE = 25;
    const MAX_FETCHES = 6;

    // runs in the page context (@grant none), so plain fetch is same-origin with reddit's cookies.
    const page_fetch = window.fetch.bind(window);

    const path = location.pathname;
    const listing_match = path.match(LISTING_RE);
    const post_match = listing_match ? null : path.match(POST_RE);
    const html_el = document.documentElement;

    function el(tag, props, ...kids) {
        const node = document.createElement(tag);
        if (props) {
            for (const [key, val] of Object.entries(props)) {
                if (val === undefined || val === null || val === false) {
                    continue;
                }
                if (key === 'class') {
                    node.className = val;
                } else if (key === 'on_click') {
                    node.addEventListener('click', val);
                } else {
                    node.setAttribute(key, val === true ? '' : val);
                }
            }
        }
        for (const kid of kids) {
            if (kid === null || kid === undefined || kid === false || kid === '') {
                continue;
            }
            node.append(kid);
        }
        return node;
    }

    function attr(node, ...names) {
        for (const name of names) {
            const val = node.getAttribute(name);
            if (val !== null && val !== '') {
                return val;
            }
        }
        return '';
    }

    function wait_for(check, done) {
        let tries = 0;
        const tick = () => {
            const result = check();
            if (result || tries >= POLL_MAX) {
                done(result);
                return;
            }
            tries += 1;
            setTimeout(tick, POLL_MS);
        };
        tick();
    }

    // -- theme

    function get_theme() {
        const theme = localStorage.getItem(THEME_KEY);
        return THEMES.includes(theme) ? theme : 'auto';
    }

    function apply_theme(theme) {
        html_el.setAttribute('data-rfix-theme', theme);
    }

    function on_theme_click(ev) {
        ev.preventDefault();
        const next = THEMES[(THEMES.indexOf(get_theme()) + 1) % THEMES.length];
        localStorage.setItem(THEME_KEY, next);
        apply_theme(next);
        ev.currentTarget.textContent = `theme: ${next}`;
    }

    // -- page classes, applied before reddit renders to avoid a flash

    function ensure_classes() {
        const wanted = ['rfix'];
        if (listing_match) {
            wanted.push('rfix-listing');
        } else if (post_match) {
            wanted.push('rfix-post');
        }
        for (const cls of wanted) {
            if (!html_el.classList.contains(cls) && !html_el.hasAttribute('data-rfix-fallback')) {
                html_el.classList.add(cls);
            }
        }
        if (!html_el.hasAttribute('data-rfix-theme')) {
            apply_theme(get_theme());
        }
    }

    // -- styles, injected at document-start so the old layout shows before reddit renders

    function inject_style() {
        const style = document.createElement('style');
        style.id = 'rfix-style';
        style.textContent = RFIX_CSS;
        (document.head || html_el).append(style);
    }

    // set once the page turns out to be real old reddit, after which everything below stays out of the way.
    let rfix_off = false;

    inject_style();
    ensure_classes();
    // reddit's router swallows internal link clicks, so keep it away from ours and let the browser navigate.
    window.addEventListener('click', ev => {
        if (rfix_off) {
            return;
        }
        const link = ev.target.closest ? ev.target.closest('#rfix-root a[href]') : null;
        if (link && link.getAttribute('href') !== '#') {
            ev.stopImmediatePropagation();
        }
    }, true);
    window.addEventListener('submit', ev => {
        if (!rfix_off && ev.target.closest && ev.target.closest('#rfix-root')) {
            ev.stopImmediatePropagation();
        }
    }, true);

    // reddit can still turn a navigation into an in-app one (its router can hook navigation itself, not
    // just clicks), which changes the url without reloading, so this script never rebuilds the page.
    // watch for the url moving to a different page and do a real load when it does. our own
    // pagination only changes rfix_page, which the page key ignores.
    const RELOAD_GUARD_KEY = 'rfix_reload';
    const RELOAD_GUARD_MS = 5000;
    const URL_POLL_MS = 250;

    function page_key(href) {
        const url = new URL(href);
        const params = ['sort', 't', 'q'].map(name => `${name}=${url.searchParams.get(name) || ''}`).join('&');
        return url.pathname.toLowerCase().replace(/\/+$/, '') + '?' + params;
    }

    const loaded_key = page_key(location.href);
    let last_href = location.href;

    function reloaded_recently(key) {
        try {
            const saved = JSON.parse(sessionStorage.getItem(RELOAD_GUARD_KEY) || 'null');
            if (saved && saved.key === key && Date.now() - saved.at < RELOAD_GUARD_MS) {
                return true;
            }
            sessionStorage.setItem(RELOAD_GUARD_KEY, JSON.stringify({key, at: Date.now()}));
        } catch (err) {
            // no storage, so no loop guard; the key check below still stops repeat reloads in one load.
        }
        return false;
    }

    let reloading = false;
    function check_url() {
        if (rfix_off || reloading || location.href === last_href) {
            return;
        }
        last_href = location.href;
        const key = page_key(location.href);
        if (key !== loaded_key && !reloaded_recently(key)) {
            reloading = true;
            location.reload();
        }
    }

    const url_timer = setInterval(check_url, URL_POLL_MS);
    window.addEventListener('popstate', check_url);
    // reddit may rewrite the html class on hydration, so put ours back.
    const class_observer = new MutationObserver(ensure_classes);
    class_observer.observe(html_el, {
        attributes: true,
        attributeFilter: ['class', 'data-rfix-theme'],
    });

    // -- old reddit detection
    // a logged-in account with the "use old reddit" preference gets real old reddit on www.reddit.com.
    // the styles above already hide the page at document-start (to avoid a flash on new reddit), so
    // decide as soon as the body is parsed and undo everything if it's old reddit.

    const NEW_REDDIT_SEL = 'shreddit-app';
    const OLD_REDDIT_SEL = '#header-bottom-left, #sr-header-area, #siteTable,' +
        ' body.listing-page, body.comments-page, body.front-page, body.profile-page';
    let layout = null;
    let layout_observer = null;

    function detect_layout() {
        if (document.querySelector(NEW_REDDIT_SEL)) {
            return 'new';
        }
        if (document.querySelector(OLD_REDDIT_SEL)) {
            return 'old';
        }
        return null;
    }

    function stand_down() {
        rfix_off = true;
        clearInterval(url_timer);
        class_observer.disconnect();
        html_el.classList.remove('rfix', 'rfix-listing', 'rfix-post');
        html_el.removeAttribute('data-rfix-theme');
        html_el.removeAttribute('data-rfix-fallback');
        for (const id of ['rfix-style', 'rfix-root']) {
            const node = document.getElementById(id);
            if (node) {
                node.remove();
            }
        }
    }

    function settle_layout(found) {
        layout = found;
        if (layout_observer) {
            layout_observer.disconnect();
            layout_observer = null;
        }
        if (found === 'old') {
            stand_down();
        }
    }

    function watch_layout() {
        const found = detect_layout();
        if (found) {
            settle_layout(found);
            return;
        }
        layout_observer = new MutationObserver(() => {
            const now = detect_layout();
            if (now) {
                settle_layout(now);
            }
        });
        layout_observer.observe(document, {childList: true, subtree: true});
    }

    watch_layout();

    // -- formatting

    function time_ago(iso) {
        const stamp = Date.parse(iso);
        if (Number.isNaN(stamp)) {
            return '';
        }
        const secs = Math.max(0, (Date.now() - stamp) / 1000);
        const units = [['year', 31536000], ['month', 2592000], ['day', 86400], ['hour', 3600], ['minute', 60]];
        for (const [name, size] of units) {
            if (secs >= size) {
                const n = Math.floor(secs / size);
                return `${n} ${name}${n === 1 ? '' : 's'} ago`;
            }
        }
        return 'just now';
    }

    function fmt_score(raw) {
        const n = Number(raw);
        if (raw === '' || !Number.isFinite(n)) {
            return '•';
        }
        if (Math.abs(n) >= 10000) {
            return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
        }
        return String(n);
    }

    function host_of(url) {
        const parsed = URL.parse ? URL.parse(url) : null;
        if (parsed) {
            return parsed.hostname.replace(/^www\./, '');
        }
        const m = url.match(/^https?:\/\/(?:www\.)?([^/]+)/);
        return m ? m[1] : '';
    }

    // -- post parsing, reads the attributes reddit puts on <shreddit-post>

    function img_src(img) {
        const src = img.getAttribute('src') || img.getAttribute('data-src') || '';
        if (src && !src.startsWith('data:')) {
            return src;
        }
        const srcset = img.getAttribute('srcset') || '';
        return srcset ? srcset.split(',').pop().trim().split(' ')[0] : '';
    }

    function find_thumb(node) {
        const img = node.querySelector(
            '[slot="thumbnail"] img, img[src*="thumbs.redditmedia"], img[src*="preview.redd.it"],' +
            ' img[src*="external-preview.redd.it"], img[src*="i.redd.it"]'
        );
        return img ? img_src(img) : '';
    }

    function parse_post(node) {
        const permalink = attr(node, 'permalink');
        const content_href = attr(node, 'content-href', 'url');
        const sub = attr(node, 'subreddit-prefixed-name') || (permalink.match(/^\/(r\/[^/]+)/) || [])[1] || '';
        const is_self = !content_href || (permalink !== '' && content_href.includes(permalink));
        const flair_el = node.querySelector('shreddit-post-flair');
        return {
            id: attr(node, 'id', 'thingid'),
            title: attr(node, 'post-title') || (node.querySelector('[slot="title"]') || {}).textContent || '(untitled)',
            permalink,
            url: is_self ? permalink : content_href,
            is_self,
            domain: is_self ? `self.${sub.replace(/^r\//, '')}` : (attr(node, 'domain') || host_of(content_href)),
            type: attr(node, 'post-type'),
            score: attr(node, 'score'),
            comments: attr(node, 'comment-count'),
            author: attr(node, 'author'),
            created: attr(node, 'created-timestamp'),
            sub,
            nsfw: node.hasAttribute('nsfw') || node.hasAttribute('is-nsfw'),
            spoiler: node.hasAttribute('spoiler'),
            stickied: node.hasAttribute('stickied') || node.hasAttribute('pinned'),
            flair: flair_el ? flair_el.textContent.trim() : '',
            thumb: find_thumb(node),
        };
    }

    function collect_posts(doc) {
        const feed = doc.querySelector('shreddit-feed');
        const scope = feed || doc;
        const seen = new Set();
        const posts = [];
        for (const node of scope.querySelectorAll('shreddit-post')) {
            if (node.closest('shreddit-ad-post') || node.hasAttribute('promoted')) {
                continue;
            }
            const post = parse_post(node);
            const key = post.id || post.permalink;
            if (!key || seen.has(key)) {
                continue;
            }
            seen.add(key);
            posts.push(post);
        }
        return posts;
    }

    function find_next_src(doc) {
        for (const partial of doc.querySelectorAll('faceplate-partial[src]')) {
            const src = partial.getAttribute('src');
            if (src.includes('more-posts') || src.includes('after=')) {
                return src;
            }
        }
        return '';
    }

    // -- header

    function build_header(sub, sort) {
        const base = sub ? `/r/${sub}` : '';
        const tabs = el('ul', {class: 'rfix-tabs'});
        for (const name of SORTS) {
            tabs.append(el('li', {class: name === sort ? 'rfix-sel' : null},
                el('a', {href: `${base}/${name}/`}, name)));
        }
        const search = el('form', {class: 'rfix-search', action: `${base}/search/`, method: 'get'},
            el('input', {name: 'q', type: 'search', placeholder: sub ? `search r/${sub}` : 'search reddit'}));
        return el('div', {id: 'rfix-header'},
            el('a', {href: '/', class: 'rfix-logo'}, 'reddit'),
            sub ? el('a', {href: `${base}/`, class: 'rfix-subname'}, sub.toLowerCase()) : null,
            tabs,
            el('div', {class: 'rfix-header-right'},
                search,
                el('a', {href: '#', class: 'rfix-theme-btn', on_click: on_theme_click}, `theme: ${get_theme()}`)));
    }

    function build_time_bar(sub, sort) {
        const base = sub ? `/r/${sub}` : '';
        const current = new URLSearchParams(location.search).get('t') || 'day';
        const bar = el('div', {class: 'rfix-timebar'}, 'links from: ');
        for (const [key, label] of TIME_RANGES) {
            bar.append(el('a', {href: `${base}/${sort}/?t=${key}`, class: key === current ? 'rfix-sel' : null}, label), ' ');
        }
        return bar;
    }

    // -- listing

    function build_thumb(post) {
        if (post.thumb && !post.nsfw && !post.spoiler) {
            return el('a', {class: 'rfix-thumb', href: post.url}, el('img', {src: post.thumb, alt: '', loading: 'lazy'}));
        }
        let label = post.is_self ? 'self' : 'link';
        if (post.nsfw) {
            label = 'nsfw';
        } else if (post.spoiler) {
            label = 'spoiler';
        } else if (post.type === 'image' || post.type === 'gallery' || post.type === 'video') {
            label = post.type;
        }
        return el('a', {class: 'rfix-thumb rfix-thumb-text', href: post.url}, label);
    }

    function build_expando(post) {
        if (post.nsfw || post.spoiler || post.is_self || !IMAGE_RE.test(post.url)) {
            return [null, null];
        }
        const box = el('div', {class: 'rfix-expando', hidden: true});
        const btn = el('button', {type: 'button', class: 'rfix-expando-btn', title: 'show image'}, '+');
        btn.addEventListener('click', () => {
            if (!box.firstChild) {
                box.append(el('a', {href: post.url}, el('img', {src: post.url, alt: ''})));
            }
            box.hidden = !box.hidden;
            btn.textContent = box.hidden ? '+' : '−';
        });
        return [btn, box];
    }

    function build_thing(post, rank) {
        const [expando_btn, expando_box] = build_expando(post);
        const comments_label = post.comments === '' ? 'comments'
            : `${post.comments} comment${post.comments === '1' ? '' : 's'}`;
        const author = post.author
            ? el('a', {href: `/user/${post.author}/`}, post.author)
            : '[deleted]';
        return el('div', {class: 'rfix-thing' + (post.stickied ? ' rfix-stickied' : '')},
            rank === null ? null : el('span', {class: 'rfix-rank'}, String(rank)),
            el('div', {class: 'rfix-mid'},
                el('div', {class: 'rfix-arrow rfix-up'}),
                el('div', {class: 'rfix-score'}, fmt_score(post.score)),
                el('div', {class: 'rfix-arrow rfix-down'})),
            build_thumb(post),
            el('div', {class: 'rfix-entry'},
                el('p', {class: 'rfix-title'},
                    post.flair ? el('span', {class: 'rfix-flair'}, post.flair) : null,
                    el('a', {href: post.url}, post.title), ' ',
                    el('span', {class: 'rfix-domain'}, `(${post.domain})`)),
                el('div', {class: 'rfix-tagline'},
                    expando_btn,
                    `submitted ${time_ago(post.created)} by `, author,
                    post.sub ? ' to ' : null,
                    post.sub ? el('a', {href: `/${post.sub}/`}, post.sub) : null),
                el('ul', {class: 'rfix-buttons'},
                    post.nsfw ? el('li', {class: 'rfix-tag-nsfw'}, 'nsfw') : null,
                    post.spoiler ? el('li', {class: 'rfix-tag-spoiler'}, 'spoiler') : null,
                    el('li', null, el('a', {href: post.permalink}, comments_label))),
                expando_box));
    }

    function build_nav(state) {
        const nav = el('div', {class: 'rfix-nav'});
        if (state.page <= 1 && !state.next_src) {
            return nav;
        }
        nav.append('view more: ');
        if (state.page > 1) {
            nav.append(el('a', {href: '#', on_click: ev => {
                ev.preventDefault();
                history.back();
            }}, '‹ prev'));
        }
        if (state.page > 1 && state.next_src) {
            nav.append(el('span', {class: 'rfix-sep'}, ' | '));
        }
        if (state.next_src) {
            nav.append(el('a', {href: '#', on_click: ev => {
                ev.preventDefault();
                go_next(state);
            }}, 'next ›'));
        }
        return nav;
    }

    function render_listing(box, state) {
        box.replaceChildren();
        const list = el('div', {class: 'rfix-sitetable'});
        state.posts.forEach((post, i) => {
            list.append(build_thing(post, state.rank + i));
        });
        if (state.posts.length === 0) {
            list.append(el('p', {class: 'rfix-notice'}, 'there doesn\'t seem to be anything here'));
        }
        box.append(list, build_nav(state));
    }

    function url_with_page(page) {
        const url = new URL(location.href);
        if (page > 1) {
            url.searchParams.set('rfix_page', String(page));
        } else {
            url.searchParams.delete('rfix_page');
        }
        return url.pathname + url.search;
    }

    function go_next(state) {
        const next = {
            rfix_src: state.next_src,
            rfix_rank: state.rank + state.posts.length,
            rfix_page: state.page + 1,
        };
        history.pushState(next, '', url_with_page(next.rfix_page));
        load_state(document.getElementById('rfix-content'), next);
    }

    function fetch_doc(src, on_doc, on_fail) {
        const url = new URL(src, location.href).href;
        page_fetch(url, {credentials: 'include'}).then(res => {
            if (!res.ok) {
                on_fail(`http ${res.status}`);
                return;
            }
            res.text().then(text => {
                on_doc(new DOMParser().parseFromString(text, 'text/html'));
            }, () => on_fail('bad response'));
        }, () => on_fail('network error'));
    }

    // reddit hands out posts in small batches, so keep pulling until a page is full.
    function fill_page(posts, next_src, done, on_fail, fetches = 0) {
        if (posts.length >= PAGE_SIZE || !next_src || fetches >= MAX_FETCHES) {
            done(posts, next_src);
            return;
        }
        fetch_doc(next_src, doc => {
            const seen = new Set(posts.map(p => p.id || p.permalink));
            const fresh = collect_posts(doc).filter(p => !seen.has(p.id || p.permalink));
            const after = find_next_src(doc);
            // a batch with nothing new means the cursor stalled, so stop there.
            const stalled = fresh.length === 0 || after === next_src;
            fill_page(posts.concat(fresh), stalled ? '' : after, done, on_fail, fetches + 1);
        }, why => {
            if (posts.length > 0) {
                done(posts, next_src);
                return;
            }
            on_fail(why);
        });
    }

    function load_page(box, start_posts, start_src, rank, page) {
        box.replaceChildren(el('p', {class: 'rfix-notice'}, 'loading…'));
        window.scrollTo(0, 0);
        const on_fail = why => {
            box.replaceChildren(
                el('p', {class: 'rfix-notice'}, `rfix: couldn't load posts (${why}). `,
                    el('a', {href: url_with_page(1)}, 'back to page 1')));
        };
        fill_page(start_posts, start_src, (posts, next_src) => {
            render_listing(box, {posts, rank, page, next_src});
        }, on_fail);
    }

    function load_state(box, saved) {
        load_page(box, [], saved.rfix_src, saved.rfix_rank, saved.rfix_page);
    }

    function show_first_page(box) {
        load_page(box, collect_posts(document), find_next_src(document), 1, 1);
    }

    function fall_back(box) {
        html_el.setAttribute('data-rfix-fallback', '');
        html_el.classList.remove('rfix-listing');
        box.replaceChildren(el('p', {class: 'rfix-notice'},
            'rfix: couldn\'t read the feed, showing reddit\'s own layout.'));
    }

    function init_listing(box) {
        window.addEventListener('popstate', ev => {
            if (ev.state && ev.state.rfix_src) {
                load_state(box, ev.state);
            } else {
                show_first_page(box);
            }
        });
        if (history.state && history.state.rfix_src) {
            load_state(box, history.state);
            return;
        }
        if (location.search.includes('rfix_page')) {
            history.replaceState(null, '', url_with_page(1));
        }
        wait_for(() => collect_posts(document).length > 0, found => {
            if (!found) {
                fall_back(box);
                return;
            }
            show_first_page(box);
        });
    }

    // -- post page, rebuilt from reddit's hidden native tree

    const COMMENT_SORTS = [
        ['confidence', 'best'],
        ['top', 'top'],
        ['new', 'new'],
        ['controversial', 'controversial'],
        ['old', 'old'],
        ['qa', 'q&a'],
    ];
    const RENDER_DELAY_MS = 150;
    const collapsed_ids = new Set();

    function outside_root(node) {
        return !node.closest('#rfix-root');
    }

    const AUTO_EXPAND_GAP_MS = 400;
    const kicked = new WeakSet();
    const expand_queue = [];
    let expand_timer = 0;

    // park a partial in the viewport so its lazy loader fires inside the hidden app.
    function kick_partial(partial) {
        if (kicked.has(partial)) {
            return;
        }
        kicked.add(partial);
        partial.classList.add('rfix-kick');
        const btn = partial.querySelector('button');
        if (btn) {
            btn.click();
        }
    }

    function media_key(src) {
        const m = src.match(/\/([^/?#]+?)(?:\.[a-z]+)?(?:[?#]|$)/i);
        return m ? m[1].replace(/^.*-/, '') : src;
    }

    function build_media(node, post) {
        const box = el('div', {class: 'rfix-media'});
        const player = node.querySelector('shreddit-player, shreddit-player-2');
        if (player) {
            box.append(player);
            return box;
        }
        const seen = new Set();
        const add = src => {
            const key = media_key(src);
            if (!src || seen.has(key)) {
                return;
            }
            seen.add(key);
            box.append(el('a', {href: src}, el('img', {src, alt: '', loading: 'lazy'})));
        };
        if (!post.is_self && IMAGE_RE.test(post.url)) {
            add(post.url);
        }
        for (const img of node.querySelectorAll('[slot="post-media-container"] img, gallery-carousel img')) {
            const src = img_src(img);
            if (/redd\.it/.test(src) && !/blur/i.test(src)) {
                add(src);
            }
        }
        return box.childElementCount > 0 ? box : null;
    }

    // slots sit deep inside the comment, so skip any that belong to a nested reply.
    function own_slot(node, name) {
        for (const found of node.querySelectorAll(`[slot="${name}"]`)) {
            if (found.closest('shreddit-comment') === node) {
                return found;
            }
        }
        return null;
    }

    function comment_time(node) {
        const created = attr(node, 'created', 'created-timestamp');
        if (created) {
            return created;
        }
        const meta = own_slot(node, 'commentMeta');
        const stamp = meta ? meta.querySelector('faceplate-timeago[ts], time[datetime]') : null;
        return stamp ? (stamp.getAttribute('ts') || stamp.getAttribute('datetime')) : '';
    }

    function build_comment(node, op) {
        const id = attr(node, 'thingid') || attr(node, 'permalink');
        const author = attr(node, 'author');
        const score = attr(node, 'score');
        const body_src = own_slot(node, 'comment');
        const body = el('div', {class: 'rfix-cbody'});
        if (body_src) {
            body.append(...Array.from(body_src.childNodes, kid => kid.cloneNode(true)));
        } else {
            body.append(el('p', {class: 'rfix-muted'}, '[removed]'));
        }
        const kids = el('div', {class: 'rfix-children'});
        const view = el('div', {class: 'rfix-comment' + (collapsed_ids.has(id) ? ' rfix-collapsed' : '')});
        const toggle = el('a', {href: '#', class: 'rfix-toggle'}, collapsed_ids.has(id) ? '[+]' : '[–]');
        toggle.addEventListener('click', ev => {
            ev.preventDefault();
            const now = view.classList.toggle('rfix-collapsed');
            toggle.textContent = now ? '[+]' : '[–]';
            if (now) {
                collapsed_ids.add(id);
            } else {
                collapsed_ids.delete(id);
            }
        });
        let author_el = el('span', {class: 'rfix-author rfix-gone'}, '[deleted]');
        if (author && author !== '[deleted]') {
            author_el = el('a', {href: `/user/${author}/`, class: 'rfix-author' + (author === op ? ' rfix-op' : '')}, author);
        }
        const n = Number(score);
        const score_text = score === '' || !Number.isFinite(n) ? '[score hidden]'
            : `${n} point${n === 1 ? '' : 's'}`;
        const permalink = attr(node, 'permalink');
        view.append(
            el('p', {class: 'rfix-ctag'}, toggle, ' ', author_el, ' ',
                el('span', {class: 'rfix-cscore'}, score_text), ' ', time_ago(comment_time(node))),
            body,
            permalink ? el('ul', {class: 'rfix-cbuttons'}, el('li', null, el('a', {href: permalink}, 'permalink'))) : null,
            kids);
        return [view, kids];
    }

    // map each "more" control in the native tree to the comment that owns it, null meaning top level.
    function group_controls() {
        const groups = new Map();
        for (const ctrl of document.querySelectorAll('faceplate-partial, a[slot="more-comments-permalink"]')) {
            if (!outside_root(ctrl) || (ctrl.parentElement && ctrl.parentElement.closest('faceplate-partial'))) {
                continue;
            }
            if (ctrl.tagName !== 'A' && !(ctrl.getAttribute('src') || '').includes('/more-comments/')) {
                continue;
            }
            const owner = ctrl.parentElement ? ctrl.parentElement.closest('shreddit-comment') : null;
            if (!groups.has(owner)) {
                groups.set(owner, []);
            }
            groups.get(owner).push(ctrl);
        }
        // reddit pairs each inline loader with a permalink fallback, keep the loader when both exist.
        for (const [owner, ctrls] of groups) {
            if (ctrls.some(ctrl => ctrl.tagName !== 'A')) {
                groups.set(owner, ctrls.filter(ctrl => ctrl.tagName !== 'A'));
            }
        }
        return groups;
    }

    function build_more(ctrl) {
        const text = ctrl.textContent.replace(/\s+/g, ' ').trim();
        if (ctrl.tagName === 'A') {
            return el('p', {class: 'rfix-more'}, el('a', {href: ctrl.getAttribute('href')}, 'continue this thread →'));
        }
        const count = text.match(/(\d[\d,]*)\s+more/i);
        const label = count ? `load more comments (${count[1]} repl${count[1] === '1' ? 'y' : 'ies'})` : 'load more comments';
        const link = el('a', {href: '#'}, kicked.has(ctrl) || expand_queue.includes(ctrl) ? 'loading…' : label);
        link.addEventListener('click', ev => {
            ev.preventDefault();
            link.textContent = 'loading…';
            kick_partial(ctrl);
        });
        return el('p', {class: 'rfix-more'}, link);
    }

    function drain_expand_queue() {
        const next = expand_queue.shift();
        if (!next) {
            expand_timer = 0;
            return;
        }
        kick_partial(next);
        expand_timer = setTimeout(drain_expand_queue, AUTO_EXPAND_GAP_MS);
    }

    function enqueue_expand(ctrl) {
        if (kicked.has(ctrl) || expand_queue.includes(ctrl)) {
            return;
        }
        expand_queue.push(ctrl);
        if (!expand_timer) {
            drain_expand_queue();
        }
    }

    // reply loaders open once scrolled near, one at a time, top-level batches stay manual.
    const proxy_ctrls = new WeakMap();
    const proxy_observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
            if (!entry.isIntersecting) {
                continue;
            }
            proxy_observer.unobserve(entry.target);
            const ctrl = proxy_ctrls.get(entry.target);
            if (ctrl) {
                entry.target.firstChild.textContent = 'loading…';
                enqueue_expand(ctrl);
            }
        }
    }, {rootMargin: '0px 0px 300px 0px'});

    function render_comments(box, op) {
        const tree = el('div', {class: 'rfix-ctree'});
        const holders = new Map();
        for (const node of document.querySelectorAll('shreddit-comment')) {
            if (!outside_root(node)) {
                continue;
            }
            const parent = node.parentElement ? node.parentElement.closest('shreddit-comment') : null;
            const target = (parent && holders.get(parent)) || tree;
            const [view, kids] = build_comment(node, op);
            target.append(view);
            holders.set(node, kids);
        }
        const groups = group_controls();
        proxy_observer.disconnect();
        for (const [owner, ctrls] of groups) {
            const target = owner ? holders.get(owner) : tree;
            if (!target) {
                continue;
            }
            for (const ctrl of ctrls) {
                const proxy = build_more(ctrl);
                target.append(proxy);
                if (owner && ctrl.tagName !== 'A' && !kicked.has(ctrl)) {
                    proxy_ctrls.set(proxy, ctrl);
                    proxy_observer.observe(proxy);
                }
            }
        }
        if (holders.size === 0 && tree.childElementCount === 0) {
            tree.append(el('p', {class: 'rfix-notice'}, 'no comments (yet)'));
        }
        box.replaceChildren(tree);
    }

    function build_comment_head(post) {
        const current = new URLSearchParams(location.search).get('sort') || 'confidence';
        const sorts = el('div', {class: 'rfix-csort'}, 'sorted by: ');
        for (const [key, label] of COMMENT_SORTS) {
            sorts.append(el('a', {href: `${location.pathname}?sort=${key}`, class: key === current ? 'rfix-sel' : null}, label), ' ');
        }
        const count = post.comments === '' ? 'comments' : `all ${post.comments} comments`;
        return el('div', {class: 'rfix-chead'}, el('div', {class: 'rfix-ccount'}, count), sorts);
    }

    function init_post(root) {
        wait_for(() => document.querySelector('shreddit-post'), node => {
            if (!node) {
                html_el.setAttribute('data-rfix-fallback', '');
                html_el.classList.remove('rfix-post');
                root.append(el('p', {class: 'rfix-notice'}, 'rfix: couldn\'t read the post, showing reddit\'s own layout.'));
                return;
            }
            const post = parse_post(node);
            const body_src = node.querySelector('[slot="text-body"]');
            const usertext = body_src
                ? el('div', {class: 'rfix-usertext rfix-cbody'}, ...Array.from(body_src.childNodes, kid => kid.cloneNode(true)))
                : null;
            const comments_box = el('div', {class: 'rfix-comments'});
            root.append(el('div', {id: 'rfix-content'},
                build_thing(post, null), usertext, build_media(node, post), build_comment_head(post), comments_box));

            // the first batch of comments may itself be a lazy partial, so start it.
            if (!document.querySelector('shreddit-comment')) {
                for (const ctrl of group_controls().get(null) || []) {
                    if (ctrl.tagName !== 'A') {
                        kick_partial(ctrl);
                    }
                }
            }
            render_comments(comments_box, post.author);

            let timer = 0;
            const observer = new MutationObserver(records => {
                if (records.every(rec => !outside_root(rec.target))) {
                    return;
                }
                clearTimeout(timer);
                timer = setTimeout(() => render_comments(comments_box, post.author), RENDER_DELAY_MS);
            });
            observer.observe(document.body, {childList: true, subtree: true});
        });
    }

    // -- entry

    function init() {
        // the whole document is parsed by now, so this is the last word on which reddit this is.
        if (layout === null) {
            settle_layout(detect_layout() || 'new');
        }
        if (rfix_off) {
            return;
        }
        const sub = (listing_match && listing_match[1]) || (post_match && post_match[1]) || null;
        const params = new URLSearchParams(location.search);
        let sort = null;
        if (listing_match) {
            sort = listing_match[2] || params.get('sort') || 'hot';
        }
        const root = el('div', {id: 'rfix-root'}, build_header(sub, sort));
        if (sort === 'top' || sort === 'controversial') {
            root.append(build_time_bar(sub, sort));
        }
        document.body.prepend(root);
        if (listing_match) {
            const box = el('div', {id: 'rfix-content'});
            root.append(box);
            init_listing(box);
        } else if (post_match) {
            init_post(root);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, {once: true});
    } else {
        init();
    }
})();
