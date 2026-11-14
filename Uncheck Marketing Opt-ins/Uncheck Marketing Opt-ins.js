// ==UserScript==
// @name         Uncheck Marketing Opt-ins
// @namespace    https://github.com/KawaiiFiveO/userscripts
// @version      1.0
// @description  Finds pre-ticked "send me news and deals" style checkboxes (newsletters, marketing emails/SMS, partner offers) on any site and unchecks them once. Works with native and custom (icon-based) checkboxes.
// @author       OneHalf
// @license      0BSD
// @match        *://*/*
// @grant        none
// @run-at       document-idle
// @noframes
// ==/UserScript==

(function () {
    'use strict';

    // 'uncheck'   = untick pre-ticked marketing boxes and tell you
    // 'highlight' = only outline them and tell you; you untick yourself
    const MODE = 'uncheck';
    const LOG = '[Untick Marketing]';

    // ==========================================
    // 1. TEXT CLASSIFICATION (English)
    // ==========================================
    const MARKETING = [
        /\bnews ?letters?\b/i,
        /\bmailing list\b/i,
        /\bmarketing\b/i,
        /\bkeep me (?:in the know|updated|informed|posted|in the loop)\b/i,
        /\b(?:sign|opt) me up\b/i,
        /\b(?:offers?|deals|promotions?|promos?|discounts?|coupons?|sales events?)\b/i,
        /\bsubscribe (?:me )?to (?:our |the )?(?:newsletter|e-?mails?|mailing list|updates|news)\b/i,
        /\b(?:third[- ]part(?:y|ies)|partners?)\b.*\b(?:contact|offers?|marketing|share)\b/i,
    ];

    // If any of these match, do nothing. Skipping is always safe; acting on an
    // inverted label ("do NOT send me offers") would opt you IN.
    const SKIP = [
        /\b(?:do not|don't|dont|never|no thanks|no,? thank you)\b/i,
        /\bopt[- ]?out\b/i,
        /\bunsubscribe\b/i,
        /\b(?:not|no longer) (?:to )?(?:receive|be contacted|get|hear)\b/i,
        /\bterms (?:and|&) conditions\b|\bterms of (?:service|use|sale)\b|\blicen[cs]e agreement\b/i,
        /\b(?:order|delivery|shipping|shipment) (?:updates|status|confirmations?|notifications?)\b/i,
    ];

    // Boilerplate like "You can unsubscribe / opt out / withdraw consent at any time"
    // appears in most real opt-in labels, so remove it before checking SKIP.
    const BOILERPLATE = /\b(?:you )?(?:can|may|are able to) (?:always )?(?:opt[- ]?out|unsubscribe|withdraw)[^.]*\.?/gi;

    const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();

    function isMarketingText(text) {
        if (!text || text.length > 600) return false;
        const core = text.replace(BOILERPLATE, ' ');
        if (SKIP.some((r) => r.test(core))) return false;
        return MARKETING.some((r) => r.test(core));
    }

    // ==========================================
    // 2. FINDING CHECKBOXES
    // ==========================================
    const NATIVE = 'input[type="checkbox"], [role="checkbox"]';
    // Icon tokens like "check", "check-24", "__check", "#checkmark", "tick" (but not "checkbox")
    const TICK_TOKEN = /(?:^|[\s_#-])(?:check|checkmark|checked|tick)(?:$|[\s_-]|\d)/i;
    // Icons for the UNticked state ("check-empty", "unchecked", "check-square-outline"...).
    // Misreading one as a tick would make us click an unticked box ON, so exclude them.
    const NOT_A_TICK = /un-?check|empty|blank|outline|square|box|[-_]off\b/i;
    // State classes like "checked", "is-checked", "--checked" ("selected" is too generic)
    const CHECKED_STATE = /(?:^|[\s_-])(?:is-)?checked(?:$|[\s_-])/i;
    const NOT_CHECKED_STATE = /(?:un|not|non)[-_]?checked/i;

    const classOf = (el) => el.getAttribute('class') || '';

    // A custom checkbox container has a class token ending in "checkbox"/"check-box",
    // e.g. "c-checkout__form__guestoptin__checkbox", "c-checkbox", "checkbox".
    function isBoxContainer(el) {
        return classOf(el).split(/\s+/).some((t) => /check-?box$/i.test(t));
    }

    function boxContainerOf(el, includeSelf) {
        let node = includeSelf ? el : el.parentElement;
        for (let depth = 0; node && node !== document.body && depth < 5; depth++, node = node.parentElement) {
            if (isBoxContainer(node)) return node;
        }
        return null;
    }

    function countBoxes(node) {
        let n = node.querySelectorAll(NATIVE).length;
        node.querySelectorAll('[class*="box" i]').forEach((el) => { if (isBoxContainer(el)) n++; });
        return n;
    }

    // Native controls (incl. visually hidden ones) take priority over custom detection,
    // so the same box is never clicked twice.
    function hasNativeControl(container) {
        if (container.matches(NATIVE) || container.querySelector(NATIVE)) return true;
        const label = container.closest('label');
        return !!(label && label.control);
    }

    const isTickToken = (s) => TICK_TOKEN.test(s) && !NOT_A_TICK.test(s.replace(/check-?box/gi, ''));
    const hasCheckedState = (el) => CHECKED_STATE.test(classOf(el)) && !NOT_CHECKED_STATE.test(classOf(el));

    // Only icon-like leaf elements count as ticks (svg/use/i/img, or an element with no
    // child elements). A wrapper/frame whose class mentions "check" would always look ticked.
    function isTickIcon(el) {
        if (el instanceof HTMLInputElement) return false;
        const tag = el.tagName.toLowerCase();
        if (tag === 'use') {
            return isTickToken(el.getAttribute('href') || el.getAttribute('xlink:href') || '');
        }
        const iconLike = tag === 'svg' || tag === 'i' || tag === 'img' || el.childElementCount === 0;
        return iconLike && isTickToken(classOf(el) + ' ' + (el.getAttribute('type') || ''));
    }

    function isVisible(el) {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) return false;
        for (let node = el, depth = 0; node && depth < 4; node = node.parentElement, depth++) {
            const style = getComputedStyle(node);
            if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) === 0) return false;
        }
        return true;
    }

    function findCustomBoxes() {
        const boxes = new Set();
        // (a) tick icons, e.g. <svg type="check-24" class="..._checkbox__check"><use href="#check-24">
        document.querySelectorAll('[class*="check" i], [type*="check" i], use, [class*="tick" i]').forEach((el) => {
            if (!isTickIcon(el)) return;
            const tick = el.tagName.toLowerCase() === 'use' ? (el.closest('svg') || el) : el;
            const container = boxContainerOf(tick, false);
            if (container) boxes.add(container);
        });
        // (b) state classes, e.g. <div class="checkbox is-checked">
        document.querySelectorAll('[class*="checked" i]').forEach((el) => {
            if (!hasCheckedState(el)) return;
            const container = boxContainerOf(el, true);
            if (container) boxes.add(container);
        });
        return boxes;
    }

    // ==========================================
    // 3. STATE + LABEL TEXT
    // ==========================================
    function nativeChecked(control) {
        if (control instanceof HTMLInputElement) return control.checked;
        return control.getAttribute('aria-checked') === 'true';
    }

    // true / false, or null when we can't tell (then we do nothing)
    function customChecked(container) {
        const all = [container, ...container.querySelectorAll('*')];
        if (all.some(hasCheckedState)) return true;
        const ticks = all.filter(isTickIcon).map((el) => (el.tagName.toLowerCase() === 'use' ? el.closest('svg') || el : el));
        if (ticks.length) return ticks.some(isVisible);
        return null;
    }

    // Walk up from the box until there's some text, without swallowing a neighbouring box's label.
    function textAround(el) {
        for (let node = el, depth = 0; node && node !== document.body && depth < 5; node = node.parentElement, depth++) {
            if (node !== el && countBoxes(node) > 1) break;
            const text = clean(node.textContent);
            if (text.length > 600) break;
            if (text) return text;
        }
        return '';
    }

    function nativeLabelText(control) {
        const parts = [];
        if (control.labels) control.labels.forEach((l) => parts.push(l.textContent));
        const labelledBy = control.getAttribute('aria-labelledby');
        if (labelledBy) {
            labelledBy.split(/\s+/).forEach((id) => {
                const el = document.getElementById(id);
                if (el) parts.push(el.textContent);
            });
        }
        parts.push(control.getAttribute('aria-label') || '');
        const text = clean(parts.join(' '));
        return text || textAround(control);
    }

    function textFor(el) {
        return el.matches(NATIVE) ? nativeLabelText(el) : textAround(el);
    }

    // ==========================================
    // 4. RESPECT THE USER'S OWN CHOICE
    // ==========================================
    // If you click any marketing checkbox yourself, the script stops touching
    // marketing boxes on this page. Its own clicks are untrusted, so they don't count.
    let userChoseMarketing = false;
    document.addEventListener('click', (e) => {
        if (!e.isTrusted || !(e.target instanceof Element)) return;
        const t = e.target;
        const label = t.closest('label');
        const box = t.closest(NATIVE) || (label && label.control) || boxContainerOf(t, true) || label;
        if (box && isMarketingText(textFor(box))) userChoseMarketing = true;
    }, true);

    // ==========================================
    // 5. ACTING
    // ==========================================
    const handled = new WeakSet(); // each box is acted on at most once

    function clickElement(el) {
        if (typeof el.click === 'function') el.click();
        else el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
    }

    function highlightTarget(el, isNative) {
        if (!isNative) return el;
        const label = (el.labels && el.labels[0]) || el.closest('label');
        if (label) return label;
        return isVisible(el) ? el : el.parentElement || el;
    }

    function outline(el, color) {
        el.style.outline = `2px dashed ${color}`;
        el.style.outlineOffset = '2px';
    }

    function handle(el, isNative) {
        if (handled.has(el) || userChoseMarketing) return;
        if (isNative && el.disabled) return;

        const checked = isNative ? nativeChecked(el) : customChecked(el);
        if (checked !== true) return;

        const text = textFor(el);
        if (!isMarketingText(text)) return;

        handled.add(el);
        const target = highlightTarget(el, isNative);

        if (MODE !== 'uncheck') {
            outline(target, '#f59e0b');
            toast('Pre-ticked marketing opt-in found', text);
            console.log(LOG, 'Found pre-ticked opt-in:', text, el);
            return;
        }

        if (isNative) {
            clickElement(el);
        } else {
            const tick = [el, ...el.querySelectorAll('*')].find((n) => isTickIcon(n) && isVisible(n));
            clickElement(tick ? (tick.tagName.toLowerCase() === 'use' ? tick.closest('svg') || tick : tick) : el);
        }

        // Frameworks can update a moment later, so verify after a short delay.
        setTimeout(() => {
            const stillChecked = isNative ? nativeChecked(el) : customChecked(el);
            if (stillChecked === true) {
                outline(target, '#ef4444');
                toast("Couldn't untick this marketing opt-in, please untick it yourself", text);
                console.warn(LOG, 'Failed to untick:', text, el);
            } else {
                outline(target, '#f59e0b');
                toast('Unticked marketing opt-in', text);
                console.log(LOG, 'Unticked:', text, el);
            }
        }, 400);
    }

    function scan() {
        if (userChoseMarketing || !document.body) return;
        document.querySelectorAll(NATIVE).forEach((control) => handle(control, true));
        findCustomBoxes().forEach((box) => {
            if (!hasNativeControl(box)) handle(box, false);
        });
    }

    // ==========================================
    // 6. TOAST
    // ==========================================
    let toastHost = null;

    function toast(title, detail) {
        if (!toastHost || !toastHost.isConnected) {
            toastHost = document.createElement('div');
            Object.assign(toastHost.style, {
                position: 'fixed', left: '16px', bottom: '16px', zIndex: '2147483647',
                display: 'flex', flexDirection: 'column', gap: '8px', maxWidth: '360px',
                pointerEvents: 'none',
            });
            document.body.appendChild(toastHost);
        }
        const item = document.createElement('div');
        Object.assign(item.style, {
            background: '#1f2937', color: '#f9fafb', padding: '10px 12px', borderRadius: '8px',
            font: '13px/1.4 system-ui, -apple-system, sans-serif', boxShadow: '0 4px 14px rgba(0,0,0,.3)',
            transition: 'opacity .3s',
        });
        const strong = document.createElement('div');
        strong.style.fontWeight = '600';
        strong.textContent = title;
        const small = document.createElement('div');
        small.style.opacity = '0.75';
        small.textContent = `"${detail.length > 110 ? detail.slice(0, 107) + '...' : detail}"`;
        item.append(strong, small);
        toastHost.appendChild(item);
        setTimeout(() => { item.style.opacity = '0'; }, 5000);
        setTimeout(() => item.remove(), 5400);
    }

    // ==========================================
    // 7. SCHEDULING
    // ==========================================
    // Throttled (not debounced) so constantly-changing pages can't starve it.
    let scanTimer = 0;
    function scheduleScan() {
        if (scanTimer) return;
        scanTimer = setTimeout(() => {
            scanTimer = 0;
            scan();
        }, 500);
    }

    new MutationObserver(scheduleScan).observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'aria-checked', 'checked'],
    });

    scan();
    setTimeout(scan, 1000); // frameworks often set the ticked state just after rendering
    setTimeout(scan, 3000);
})();
