// ==UserScript==
// @name         Wikipedia Redirect
// @namespace    https://github.com/KawaiiFiveO/userscripts
// @version      1.0
// @description  Redirects mobile Wikipedia (*.m.wikipedia.org) to desktop and forces the legacy Vector skin (useskin=vector), keeping it on the links you follow.
// @author       OneHalf
// @license      0BSD
// @match        https://*.wikipedia.org/*
// @match        https://wikipedia.org/*
// @grant        none
// @run-at       document-start
// @noframes
// ==/UserScript==

(function () {
    'use strict';

    // 'vector' = legacy Vector (2010). Change to 'vector-2022' for the new Vector.
    const SKIN = 'vector';

    // xx.m.wikipedia.org -> xx.wikipedia.org (bare m.wikipedia.org -> www.wikipedia.org)
    const MOBILE_HOST = /^(?:([a-z0-9-]+)\.)?m\.wikipedia\.org$/i;
    const LOOP_GUARD_KEY = 'wikipedia-redirect-log';

    function isWikipediaHost(host) {
        return host === 'wikipedia.org' || host.endsWith('.wikipedia.org');
    }

    // Returns the desktop + SKIN version of a Wikipedia URL, or null if it isn't a Wikipedia page.
    function toDesktopSkinUrl(input) {
        const url = new URL(input, location.href);
        if (!/^https?:$/.test(url.protocol) || !isWikipediaHost(url.hostname)) return null;

        const mobile = url.hostname.match(MOBILE_HOST);
        if (mobile) {
            url.hostname = mobile[1] ? `${mobile[1]}.wikipedia.org` : 'www.wikipedia.org';
            // Sets Wikipedia's "stay on desktop" cookie, so phones/tablets aren't
            // bounced straight back to the mobile site (which would loop).
            url.searchParams.set('mobileaction', 'toggle_view_desktop');
        }

        if (url.searchParams.get('useskin') !== SKIN) url.searchParams.set('useskin', SKIN);
        return url;
    }

    // Safety net: never redirect more than 3 times in 10s (per site) in case something loops.
    function redirectAllowed() {
        try {
            const now = Date.now();
            const log = JSON.parse(sessionStorage.getItem(LOOP_GUARD_KEY) || '[]')
                .filter((t) => now - t < 10000);
            if (log.length >= 3) return false;
            log.push(now);
            sessionStorage.setItem(LOOP_GUARD_KEY, JSON.stringify(log));
            return true;
        } catch (e) {
            return true;
        }
    }

    // ==========================================
    // 1. REDIRECT THE CURRENT PAGE (before it renders)
    // ==========================================
    const current = new URL(location.href);

    // action=submit is the edit preview / "show changes" page, which is the
    // result of a POST. Redirecting would turn it into a GET and lose the edit.
    if (current.searchParams.get('action') !== 'submit') {
        const target = toDesktopSkinUrl(current.href);
        if (target && target.href !== current.href && redirectAllowed()) {
            location.replace(target.href);
            return;
        }
    }

    // ==========================================
    // 2. REWRITE LINKS (avoids a redirect on every click)
    // ==========================================
    function rewriteLink(a) {
        if (!(a instanceof HTMLAnchorElement)) return; // skips SVG <a>, whose href is read-only
        const raw = a.getAttribute('href');
        // Leave in-page "#section" links alone, or they'd trigger a full reload.
        if (!raw || raw.startsWith('#') || /^(?:javascript|mailto|tel):/i.test(raw)) return;

        let target;
        try {
            target = toDesktopSkinUrl(a.href);
        } catch (e) {
            return;
        }
        if (target && a.href !== target.href) a.href = target.href;
    }

    function rewriteLinksIn(node) {
        if (node.nodeType !== Node.ELEMENT_NODE) return;
        if (node.matches('a[href]')) rewriteLink(node);
        node.querySelectorAll('a[href]').forEach(rewriteLink);
    }

    // Keep the skin on form submissions (search box, edit form, etc.).
    // getAttribute() because MediaWiki forms can contain inputs named "action"/"method",
    // which shadow form.action / form.method.
    document.addEventListener('submit', (e) => {
        const form = e.target;
        if (!(form instanceof HTMLFormElement)) return;

        let action;
        try {
            action = new URL(form.getAttribute('action') || location.href, location.href);
        } catch (err) {
            return;
        }
        if (!isWikipediaHost(action.hostname)) return;

        if ((form.getAttribute('method') || 'get').toLowerCase() === 'get') {
            // GET forms replace the action's query string with the form fields
            let input = form.querySelector('input[name="useskin"]');
            if (!input) {
                input = document.createElement('input');
                input.type = 'hidden';
                input.name = 'useskin';
                form.appendChild(input);
            }
            input.value = SKIN;
        } else {
            action.searchParams.set('useskin', SKIN);
            form.setAttribute('action', action.href);
        }
    }, true);

    function start() {
        rewriteLinksIn(document.documentElement);
        // Catch links added later: search suggestions, page previews, collapsible sections.
        new MutationObserver((mutations) => {
            for (const m of mutations) m.addedNodes.forEach(rewriteLinksIn);
        }).observe(document.documentElement, { childList: true, subtree: true });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', start, { once: true });
    } else {
        start();
    }
})();
