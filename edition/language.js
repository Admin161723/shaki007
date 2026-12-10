/* One small, first-party language control for the public site, account and atlas. */
(() => {
  'use strict';
  const langs=Object.freeze(['fa','en','ru','zh','ko']), captions=['زبان صفحه','Page language','Язык страницы','页面语言','페이지 언어'];
  const valid=v=>langs.includes(v), query=()=>new URL(location.href).searchParams.get('lang');
  const saved=()=>{try{return localStorage.getItem('site_lang');}catch{return null;}};
  let current=[query(),saved(),'fa'].find(valid),canSave=true;
  function sync(){document.documentElement.lang=current;document.documentElement.dir=current==='fa'?'rtl':'ltr';for(const node of document.querySelectorAll('select[data-site-language]')){node.value=current;node.setAttribute('aria-label',captions[langs.indexOf(current)]);}}
  function set(lang,{remember=true,url=false}={}){if(!valid(lang))return;const changed=current!==lang;current=lang;
    if(remember){try{localStorage.setItem('site_lang',lang);canSave=true;}catch{canSave=false;}}
    if(url){try{const u=new URL(location.href);u.searchParams.set('lang',lang);history.replaceState(history.state,'',u);}catch{}}
    sync();if(changed)window.dispatchEvent(new CustomEvent('shaki:language',{detail:lang}));}
  window.ShakiLang=Object.freeze({langs,get current(){return current;},set,sync});
  set(current);
  document.addEventListener('change',e=>{if(e.target.matches?.('select[data-site-language]'))set(e.target.value,{url:true});});
  document.addEventListener('DOMContentLoaded',sync);
  window.addEventListener('pageshow',e=>{if(e.persisted)set([query(),saved(),current].find(valid));});
  window.addEventListener('popstate',()=>{if(valid(query()))set(query());});
  window.addEventListener('storage',e=>{if(e.key==='site_lang'&&valid(e.newValue))set(e.newValue,{remember:false,url:valid(query())});});
  // If storage is disabled, pass the chosen language only to known site pages, never external links or APIs.
  document.addEventListener('click',e=>{if(canSave||current==='fa')return;const a=e.target.closest?.('a[href]');if(!a||a.hasAttribute('download')||a.getAttribute('href').startsWith('#'))return;const u=new URL(a.href,location.href);if(u.origin!==location.origin||!/^\/(?:|index\.html|Hk\.html|Man\.html|news[1-6]\.html|account\/(?:index\.html|privacy\.html)?|profile-atlas\/(?:cities|sources)\.html)$/.test(u.pathname))return;u.searchParams.set('lang',current);a.href=u.href;},true);
})();
