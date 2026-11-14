// ==UserScript==
// @name         Canvas Auto Mark Done + Next
// @namespace    https://github.com/KawaiiFiveO/userscripts
// @version      1.3
// @description  Automatically marks Canvas module pages as done and clicks Next. Works on any *.instructure.com Canvas site; see the comment below to add a custom Canvas domain.
// @author       OneHalf
// @license      0BSD
// @match        https://*.instructure.com/courses/*
// @grant        none
// @run-at       document-start
// @noframes
// ==/UserScript==

// ---------------------------------------------------------------------------
// Using a Canvas site that is NOT on *.instructure.com (e.g. canvas.myschool.edu)?
// Either:
//   - Tampermonkey: Dashboard -> this script -> Settings -> "User matches" ->
//     add  https://canvas.myschool.edu/courses/*   (survives script updates), or
//   - add another line above:  // @match  https://canvas.myschool.edu/courses/*
// ---------------------------------------------------------------------------

(function () {
    'use strict';

    // ==========================================
    // 1. CONFIGURATION & SELECTORS
    // ==========================================
    const SELECTORS = {
        doneButton: '#mark-as-done-checkbox',
        // First match wins. Class-based fallbacks keep working on Canvas sites
        // whose UI language isn't English (the aria-label is translated).
        nextButton: [
            'a[aria-label="Next Module Item"]',
            '.module-sequence-footer-button--next a',
            'a.module-sequence-footer-button--next',
        ],
    };

    const DELAY_AFTER_PAGE_LOAD = 1200; // ms to wait after load
    const DELAY_BEFORE_NAVIGATE = 900;  // ms to wait after marking done
    const BUTTON_SEARCH_TIMEOUT = 6000; // ms to wait for the button to appear

    const STORAGE_KEY = 'canvas_auto_advance_running';
    const WIDGET_ID = 'canvas-auto-runner-widget';

    let isRunningLoop = false;

    // --- Helpers ---
    const delay = (ms) => new Promise(res => setTimeout(res, ms));

    function isAutoRunning() {
        try {
            return sessionStorage.getItem(STORAGE_KEY) === 'true';
        } catch (e) {
            return false;
        }
    }

    function setAutoRunning(state) {
        try {
            if (state) sessionStorage.setItem(STORAGE_KEY, 'true');
            else sessionStorage.removeItem(STORAGE_KEY);
        } catch (e) {
            console.warn('[Canvas Auto Mark Done] sessionStorage unavailable', e);
        }
        updateUI();
    }

    function isQuizPage() {
        return /\/quizzes(\/|$)/.test(location.pathname);
    }

    // ==========================================
    // 2. PAGE VISIBILITY SPOOFING (only while auto-running)
    // ==========================================
    // Keeps Canvas behaving as if the tab were visible so auto-run continues in a
    // background tab. Previously this was always on, and the capture-phase 'blur'
    // listener on window swallowed blur events for EVERY element on Canvas
    // (breaking editors, form validation and autosave). Now it:
    //   - only applies while auto-run is on,
    //   - only blocks window/document-level events, not element blur,
    //   - never applies on quiz pages.
    const shouldSpoof = () => isAutoRunning() && !isQuizPage();

    function spoofDocumentGetter(prop, fakeValue) {
        const desc = Object.getOwnPropertyDescriptor(Document.prototype, prop);
        if (!desc || typeof desc.get !== 'function') return; // e.g. webkitVisibilityState in Firefox
        Object.defineProperty(document, prop, {
            configurable: true,
            get() {
                return shouldSpoof() ? fakeValue : desc.get.call(this);
            },
        });
    }

    try {
        spoofDocumentGetter('hidden', false);
        spoofDocumentGetter('visibilityState', 'visible');
        spoofDocumentGetter('webkitVisibilityState', 'visible');

        const blockWindowLevelEvent = (e) => {
            if (shouldSpoof() && (e.target === window || e.target === document)) {
                e.stopImmediatePropagation();
            }
        };
        window.addEventListener('visibilitychange', blockWindowLevelEvent, true);
        window.addEventListener('blur', blockWindowLevelEvent, true);
    } catch (e) {
        console.warn('[Canvas Auto Mark Done] Visibility spoofing failed', e);
    }

    // ==========================================
    // 3. DOM HELPERS
    // ==========================================
    function isItemDone(button) {
        return button.classList.contains('btn-success') ||
               button.querySelector('.icon-complete') !== null;
    }

    function findNextButton() {
        for (const selector of SELECTORS.nextButton) {
            const el = document.querySelector(selector);
            if (el) return el;
        }
        return null;
    }

    async function waitForElement(selector, timeout) {
        const start = Date.now();
        while (Date.now() - start < timeout) {
            const el = document.querySelector(selector);
            if (el) return el;
            await delay(250);
        }
        return null;
    }

    async function waitForDoneConfirmation(button, timeout = 5000) {
        const start = Date.now();
        while (Date.now() - start < timeout) {
            // Canvas may re-render the button; re-query so we don't watch a detached node.
            const current = button.isConnected ? button : document.querySelector(SELECTORS.doneButton);
            if (current && isItemDone(current)) return true;
            await delay(200);
        }
        return false;
    }

    // ==========================================
    // 4. MAIN WORKFLOW
    // ==========================================
    async function runLoop() {
        if (!isAutoRunning() || isRunningLoop) return;
        isRunningLoop = true;

        try {
            updateStatus('Waiting for page elements...');
            await delay(DELAY_AFTER_PAGE_LOAD);

            if (!isAutoRunning()) return;

            updateStatus("Looking for 'Mark as done'...");
            const doneButton = await waitForElement(SELECTORS.doneButton, BUTTON_SEARCH_TIMEOUT);
            if (!isAutoRunning()) return;

            // Stop condition 1: No "Mark as done" button
            if (!doneButton) {
                updateStatus("Stopped: No 'Mark as done' button on this page.");
                setAutoRunning(false);
                return;
            }

            // Click mark as done if needed
            if (!isItemDone(doneButton)) {
                updateStatus("Clicking 'Mark as done'...");
                doneButton.click();

                const saved = await waitForDoneConfirmation(doneButton);
                if (!saved) {
                    updateStatus('Error: Save timed out. Halting.');
                    setAutoRunning(false);
                    return;
                }
            } else {
                updateStatus('Already marked done.');
            }

            await delay(DELAY_BEFORE_NAVIGATE);
            if (!isAutoRunning()) return;

            // Stop condition 2: No Next button found
            const nextButton = findNextButton();
            if (!nextButton) {
                updateStatus('Finished: No next module item.');
                setAutoRunning(false);
                return;
            }

            updateStatus('Moving to next page...');
            await delay(400);
            if (!isAutoRunning()) return;

            // Background tabs sometimes ignore synthetic clicks,
            // so navigate via the link's URL when there is one.
            if (nextButton.href) {
                window.location.href = nextButton.href;
            } else {
                nextButton.click();
            }
        } catch (err) {
            console.error('[Canvas Auto Mark Done]', err);
            updateStatus('Error: ' + (err && err.message ? err.message : err));
            setAutoRunning(false);
        } finally {
            isRunningLoop = false;
        }
    }

    // ==========================================
    // 5. FLOATING UI
    // ==========================================
    let toggleBtn = null;
    let statusText = null;

    function ensureUI() {
        if (!document.body) return;
        const existing = document.getElementById(WIDGET_ID);
        if (existing) return;

        const container = document.createElement('div');
        container.id = WIDGET_ID;
        Object.assign(container.style, {
            position: 'fixed',
            bottom: '20px',
            right: '20px',
            zIndex: '999999',
            backgroundColor: '#2D3B45',
            color: '#FFFFFF',
            padding: '12px 16px',
            borderRadius: '8px',
            boxShadow: '0 4px 14px rgba(0,0,0,0.3)',
            fontFamily: 'system-ui, -apple-system, sans-serif',
            fontSize: '13px',
            minWidth: '220px',
        });

        // Keep the last status if the widget is being re-created after Canvas re-rendered the page
        const previousStatus = statusText ? statusText.textContent : '';

        toggleBtn = document.createElement('button');
        toggleBtn.type = 'button';
        Object.assign(toggleBtn.style, {
            width: '100%',
            padding: '8px 12px',
            border: 'none',
            borderRadius: '4px',
            fontWeight: 'bold',
            cursor: 'pointer',
            marginBottom: '6px',
        });

        toggleBtn.addEventListener('click', () => {
            if (isAutoRunning()) {
                setAutoRunning(false);
                updateStatus('Paused manually.');
            } else {
                setAutoRunning(true);
                runLoop();
            }
        });

        statusText = document.createElement('div');
        Object.assign(statusText.style, {
            color: '#C7CDD1',
            fontSize: '11px',
            textAlign: 'center',
        });
        statusText.textContent = previousStatus;

        container.appendChild(toggleBtn);
        container.appendChild(statusText);
        document.body.appendChild(container);

        updateUI();
    }

    function updateStatus(text) {
        if (statusText) statusText.textContent = text;
    }

    function updateUI() {
        if (!toggleBtn || !statusText) return;
        if (isAutoRunning()) {
            toggleBtn.textContent = '⏹ Stop Auto-Run';
            toggleBtn.style.backgroundColor = '#EE0612';
            toggleBtn.style.color = '#FFFFFF';
        } else {
            toggleBtn.textContent = '▶ Start Auto-Run';
            toggleBtn.style.backgroundColor = '#008EE2';
            toggleBtn.style.color = '#FFFFFF';
            if (!statusText.textContent || statusText.textContent.startsWith('Waiting')) {
                updateStatus('Idle');
            }
        }
    }

    // ==========================================
    // 6. INITIALIZATION & OBSERVERS
    // ==========================================
    function init() {
        ensureUI();
        if (isAutoRunning()) runLoop();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }

    // Re-add the widget if Canvas wipes it, and resume after in-page (SPA) navigation.
    let lastUrl = location.href;
    let observerScheduled = false;
    const observer = new MutationObserver(() => {
        if (observerScheduled) return;
        observerScheduled = true;
        // setTimeout, not requestAnimationFrame: rAF never fires in background tabs.
        setTimeout(() => {
            observerScheduled = false;
            ensureUI();
            if (location.href !== lastUrl) {
                lastUrl = location.href;
                if (isAutoRunning()) runLoop();
            }
        }, 100);
    });

    observer.observe(document.documentElement, { childList: true, subtree: true });
})();
