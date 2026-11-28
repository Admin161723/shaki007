(function (w, d) {
    'use strict';
    if (w.ShakiNewsReaderV2) return;
    w.ShakiNewsReaderV2 = true;
    function id(key) { return d.getElementById(key); }
    function ownNewsForm() { return id('news-search-demo'); }
    function matchesAncestor(node, parent) {
        while (node && node !== d) { if (node === parent) return true; node = node.parentNode; }
        return false;
    }
    function fold(value) {
        var s = String(value || '').toLowerCase();
        if (s.normalize) s = s.normalize('NFKC');
        return s.replace(/[\u064a\u0649]/g, '\u06cc').replace(/\u0643/g, '\u06a9')
            .replace(/[\u0640\u064b-\u065f\u0670\u06d6-\u06ed]/g, '')
            .replace(/[\s\u200b-\u200f\u202a-\u202e\u2066-\u2069\u060c\u061b\u061f.,!?;:"'«»()\-\/]+/g, ' ').replace(/^\s+|\s+$/g, '');
    }
    var counts = {fa:['{n} خبر','{n} نتیجه از {total} خبر'],en:['News: {n}','{n} of {total} articles'],ru:['Новостей: {n}','Найдено: {n} из {total}'],zh:['共 {n} 条新闻','找到 {n} 条，共 {total} 条'],ko:['전체 뉴스 {n}건','전체 {total}건 중 {n}건']};
    function number(n, lang) {
        if (lang === 'fa') return String(n).replace(/[0-9]/g, function (c) { return '۰۱۲۳۴۵۶۷۸۹'.charAt(+c); });
        return String(n);
    }
    function hidden(el, yes) {
        if (!el) return;
        if (yes) el.setAttribute('hidden',''); else el.removeAttribute('hidden');
    }
    function filter(form) {
        var input = id('news-query'), grid = id('news-results'), status = id('news-result-count');
        if (!form || !grid || !input) return;
        var q = fold(input.value), terms = q ? q.split(' ') : [], n = 0, cards = grid.querySelectorAll('.news-card');
        for (var i=0; i<cards.length; i++) {
            var card=cards[i], source=(card.getAttribute('data-search-text') || '') + ' ' + (card.textContent || '');
            var text=fold(source).replace(/\s/g,''), ok=true;
            for (var j=0; j<terms.length; j++) if (text.indexOf(terms[j]) < 0) { ok=false; break; }
            hidden(card,!ok); if(ok) n++;
        }
        hidden(grid,!n); hidden(d.querySelector('.ns-empty'),n!==0); hidden(form.querySelector('.ns-clear'),!input.value);
        var lang=(d.documentElement.lang || 'fa').split('-')[0], strings=counts[lang] || counts.fa;
        if (status) status.textContent=strings[terms.length ? 1 : 0].replace('{n}',number(n,lang)).replace('{total}',number(cards.length,lang));
    }
    function fallbackForm() {
        var f=ownNewsForm();
 
        return f && f.getAttribute('data-ready') !== '1' ? f : null;
    }
    function clear(f) { var input=id('news-query'); if(input) { input.value=''; filter(f); input.focus(); } }
    d.addEventListener('input',function(e){ var f=fallbackForm(); if(f && e.target===id('news-query')) filter(f); });
    d.addEventListener('submit',function(e){ var f=fallbackForm(); if(f && e.target===f) { e.preventDefault(); filter(f); } });
    d.addEventListener('click',function(e){ var f=fallbackForm(); if(!f) return; var c=f.querySelector('.ns-clear'), r=d.querySelector('.ns-empty button'); if((c && matchesAncestor(e.target,c)) || (r && matchesAncestor(e.target,r))) { e.preventDefault(); clear(f); } });
    d.addEventListener('keydown',function(e){ var f=fallbackForm(); if(f && e.target===id('news-query') && (e.key==='Escape'||e.keyCode===27) && e.target.value) { e.preventDefault(); clear(f); } });
    function enhanceTicker() {
        var track=id('news-headlines-static');
      
        if(!track || typeof w.newestNews!=='function' || typeof w.buildTicker!=='function' || !track.replaceChildren) return;
        var backup=track.cloneNode(true);
        try {
            track.id='news-track'; w.buildTicker();
            if(!track.querySelector('a[href]') || !track.textContent.replace(/\s/g,'')) throw new Error('empty ticker');
        } catch (e) { if(track.parentNode) track.parentNode.replaceChild(backup,track); }
    }
    function mount() {
        enhanceTicker();
        var f=ownNewsForm(), input=id('news-query'); if(!f || !input) return;
    
        if(!f.getAttribute('data-reader-mounted')) {
            f.setAttribute('data-reader-mounted','1');
            var m=/(?:^\?|&)q=([^&]*)/.exec(w.location.search);
            if(m && !input.value) { try{input.value=decodeURIComponent(m[1].replace(/\+/g,' '));}catch(e){} }
        }
        filter(f);
    }
    if(d.readyState==='loading') d.addEventListener('DOMContentLoaded',mount); else mount();
    w.addEventListener('pageshow',mount);
   
    if(w.MutationObserver && d.body) new w.MutationObserver(mount).observe(d.body,{childList:true});
}(window, document));
