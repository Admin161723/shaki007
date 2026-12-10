/* Only handles cancelable events delivered to this page. This is not access control. */
(() => {
    'use strict';
    const root = document.documentElement;
    if (root.hasAttribute('data-shaki-shortcuts')) return;
    root.setAttribute('data-shaki-shortcuts', '1');

    const gecko = /\bFirefox\/\d+/.test(navigator.userAgent);
    const panels = new Set(['I', 'J', 'C', 'K', 'E']); // Toolbox, console, inspector and network.
    const editor = el => el instanceof Element && (el.isContentEditable ||
        el.matches('input, textarea, select, option, [role="textbox"], [role="searchbox"], [role="combobox"]'));
    const inEditor = e => e.composedPath().some(editor);
    function letter(e) {
        // Respect remapped Latin keyboards; use the physical key for non-Latin layouts.
        if (/^[A-Za-z]$/.test(e.key || '')) return e.key.toUpperCase();
        return /^Key[A-Z]$/.test(e.code || '') ? e.code.slice(3) : '';
    }
    function opensTool(e) {
        if (e.isComposing || e.key === 'Process' || e.keyCode === 229 ||
            (!e.metaKey && e.getModifierState?.('AltGraph'))) return false;
        const ctrl = e.ctrlKey, cmd = e.metaKey, opt = e.altKey, shift = e.shiftKey;
        const f = /^F\d{1,2}$/.test(e.key) ? e.key : e.code;
        if (!ctrl && !cmd && !opt) {
            if (!shift) return f === 'F12';
            // These are tools in Firefox; e.g. Shift+F5 must stay a reload in Chromium.
            return gecko && ['F5', 'F7', 'F9'].includes(f);
        }
        const k = letter(e);
        if (ctrl && !cmd && !opt) {
            if (shift) return panels.has(k) || (gecko && (k === 'M' || k === 'Z') && !inEditor(e));
            return k === 'U' && !inEditor(e); // Ctrl+U may edit a line or format text.
        }
        if (cmd && !ctrl && !opt) {
            if (shift) return k === 'C';
            return k === 'U' && !inEditor(e);
        }
        if (cmd && opt && !ctrl && !shift) {
            return k === 'U' || panels.has(k) || (gecko && (k === 'M' || k === 'Z') && !inEditor(e));
        }
        return gecko && shift && opt && (ctrl !== cmd) && k === 'I';
    }
    const capture = {capture: true, passive: false};
    window.addEventListener('keydown', e => {
        if (e.cancelable && !e.defaultPrevented && opensTool(e)) e.preventDefault();
    }, capture);
    window.addEventListener('contextmenu', e => {
        // Native text editing, spell check, selection lists and media controls retain their menus.
        if (!e.cancelable || inEditor(e) || e.composedPath().some(el => el instanceof Element && el.matches('audio, video'))) return;
        e.preventDefault();
    }, capture);
})();
