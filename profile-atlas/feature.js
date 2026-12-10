import {province as provinceLabel,town as townLabel,county as countyLabel,area as areaLabel,zone as zoneLabel,names as cityAliases} from './place-names.js?v=a32ee05e8584';
/* Home widgets, isolated from the site's navigation, votes, audio playlist and news code.
   The stylesheet in the home-only body fragment imports this module on first load, including
   a cold client-side navigation from an older news page. Custom elements own their lifecycle. */
const base=new URL('.',import.meta.url);
const locales={
 fa:['پروفایل‌ها','پروفایل دیگر','توقف چرخش خودکار','ادامهٔ چرخش خودکار','رامتین','دفتر جغرافیا · تقسیمات ۱۴۰۴','اطلس ایران','روی یک استان بزن یا نام شهری را جست‌وجو کن.','جست‌وجو در همهٔ شهرها','مثلاً بندر انزلی','استان','شهرستان','شهر','همهٔ استان‌ها','همهٔ شهرستان‌ها','کل ایران','ایران','استان‌ها','شهرستان‌ها','شهرها','نتیجه','نمایش بیشتر','شهری با این نام پیدا نشد.','مرز استان','نقطهٔ شهر','پهنهٔ آبی','دربارهٔ نقشه و منابع داده','نقطه‌ها محل شهرها هستند، نه محدودهٔ قانونی شهرداری. برای شهرستان‌های فاقد مرز همخوان، شهرها نمایش داده می‌شوند و مرزی حدس زده نشده است.','منابع، مجوزها و دریافت داده','فهرست متنی همهٔ شهرها','مناطق ثبت‌شدهٔ این شهر','بخش','مرز همخوان برای این شهرستان در دسترس نیست.','دریای خزر','خلیج فارس','دریای عمان','دادهٔ نقشه بارگیری نشد؛ فهرست متنی همچنان در دسترس است.','تلاش دوباره'],
 en:['Profiles','Other profile','Pause rotation','Resume rotation','Ramtin','FIELD ATLAS · 1404 SH','Atlas of Iran','Choose a province or search by a city’s local or international name.','Search all cities','For example: Tehran','Province','County','Cities','All provinces','All counties','All Iran','Iran','Provinces','Counties','Cities','Results','Show more','No matching city.','Province boundary','City location','Water','Map notes & data','Dots are city locations, not municipal boundaries. No missing county boundary is guessed.','Sources, licences and data','Text directory of all cities','Urban districts in this city','District','No matching county outline is available.','Caspian Sea','Persian Gulf','Gulf of Oman','Map data could not load. The text directory is available.','Try again'],
 ru:['Профили','Другой профиль','Приостановить смену','Продолжить смену','Рамтин','ГЕОГРАФИЧЕСКИЙ АТЛАС · 1404','Атлас Ирана','Выберите провинцию или найдите город по местному или международному названию.','Поиск по всем городам','Например: Тегеран','Провинция','Шахрестан','Городов','Все провинции','Все шахрестаны','Весь Иран','Иран','Провинции','Шахрестаны','Города','Результаты','Показать ещё','Город не найден.','Граница провинции','Город','Водоём','О карте и данных','Точки обозначают города, а не границы муниципалитетов. Недостающие границы не дорисованы.','Источники, лицензии и данные','Справочник городов','Районы этого города','Бахш','Для шахрестана нет соответствующей границы.','Каспийское море','Персидский залив','Оманский залив','Не удалось загрузить карту. Доступен текстовый справочник.','Повторить'],
 zh:['个人资料','切换资料','暂停轮播','继续轮播','拉姆廷','地理图集 · 伊朗历 1404 年','伊朗地图集','选择一个省，或按当地名称、中文名或拉丁拼写搜索城市。','搜索所有城市','例如：德黑兰','省','县','城市','所有省','所有县','全伊朗','伊朗','省','县','城市','结果','显示更多','未找到城市。','省界','城市位置','水域','地图与数据说明','圆点表示城市的位置，不代表市界。没有对应数据的县不绘制边界。','来源、许可及数据','城市文字目录','该市的城区','区','没有对应的县界。','里海','波斯湾','阿曼湾','地图数据未能载入，仍可使用文字目录。','重试'],
 ko:['프로필','다른 프로필','자동 전환 중지','자동 전환 재개','람틴','지리 지도 · 이란력 1404년','이란 지도','주를 선택하거나 도시의 현지 이름, 한글 또는 로마자 표기로 검색하세요.','전체 도시 검색','예: 테헤란','주','군','도시','전체 주','전체 군','이란 전체','이란','주','군','도시','결과','더 보기','일치하는 도시가 없습니다.','주 경계','도시 위치','수역','지도와 데이터 안내','점은 도시의 위치이며 행정상의 시 경계가 아닙니다. 확인되지 않은 군 경계는 표시하지 않습니다.','출처, 이용 조건 및 데이터','전체 도시 목록','이 도시의 구역','구','일치하는 군 경계가 없습니다.','카스피해','페르시아만','오만만','지도 데이터를 불러오지 못했습니다. 도시 목록을 이용하세요.','다시 시도']};
const keys='profiles other pause play ramtin eyebrow atlas hint search placeholder province county town allp allc reset country provinces counties towns results more none bound pin water info note sources directory zones district noborder sea1 sea2 sea3 error retry'.split(' ');
const lang=()=>Object.hasOwn(locales,document.documentElement.lang)?document.documentElement.lang:'fa';const text=(k,l=lang())=>locales[l][keys.indexOf(k)]||locales.fa[keys.indexOf(k)];
const faNum=new Intl.NumberFormat('fa-IR');const num=(v,l=lang())=>l==='fa'?faNum.format(v):new Intl.NumberFormat(l).format(v);
const per=new Intl.Collator('fa',{numeric:true,sensitivity:'base'});const sortBy=(a,b)=>per.compare(a,b);
function fold(v){return String(v||'').normalize('NFKD').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[يىئ]/g,'ی').replace(/ك/g,'ک').replace(/[ةۀ]/g,'ه').replace(/ؤ/g,'و').replace(/ء/g,'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');}
const $=(node,sel)=>node.querySelector(sel);function el(tag,cls,txt){let e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;}
function watchLang(fn){const o=new MutationObserver(fn);o.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});return o;}
class Profiles extends HTMLElement {
 connectedCallback() {
  queueMicrotask(() => {
   if (!this.isConnected || this.abort || !$(this,'.sp-stage')) return;
   this.abort = new AbortController();
   const signal = this.abort.signal, events = {signal};
   this.m = matchMedia('(prefers-reduced-motion: reduce)');
   this.paused = this.m.matches;
   this.setAttribute('data-ready',''); this.change(0);
   $(this,'[data-next]').addEventListener('click',() => { this.next(); this.schedule(); },events);
   $(this,'[data-pause]').addEventListener('click',() => { this.paused=!this.paused; this.labels(); this.schedule(); },events);
   this.m.addEventListener('change',e => { this.paused=e.matches; this.labels(); this.schedule(); },events);
   document.addEventListener('visibilitychange',() => this.schedule(),events);
   window.addEventListener('pagehide',() => clearInterval(this.timer),events);
   window.addEventListener('pageshow',() => this.schedule(),events);
   this.obs=watchLang(() => this.labels()); this.schedule();
   this.loadExtra(signal);
  });
 }
 loadExtra(signal) {
  const stage=$(this,'.sp-stage');
  if (stage.querySelector('[data-extra-photo="p"]')) return;
  // Keep the two original profiles working until a real image has actually loaded.
  // No empty slide, substitute portrait, or misleading third indicator on a 404.
  const img=new Image(248,248); img.decoding='async'; img.alt='';
  img.addEventListener('load',() => {
   if (signal.aborted || !this.isConnected || !img.naturalWidth || !img.naturalHeight ||
       stage.querySelector('[data-extra-photo="p"]')) return;
   const frame=el('figure','sp-portrait'); frame.dataset.extraPhoto='p';
   frame.append(img,el('figcaption','','asal')); stage.append(frame);
   $(this,'.sp-bars').append(document.createElement('i'));
   // The existing CSS handles the fade, transform transition and reduced-motion override.
   this.change(this.i);
  },{signal,once:true});
  // Match the published filename; allow a future case-only rename without a broken slide.
  img.addEventListener('error',() => {
   if (!signal.aborted && this.isConnected) img.src=new URL('../p.png',base).href;
  },{signal,once:true});
  img.src=new URL('../P.png',base).href;
 }
 labels() {
  const tx=k=>text(k); this.setAttribute('aria-label',tx('profiles'));
  const second=this.querySelectorAll('.sp-stage figcaption')[1];if(second)second.textContent=tx('ramtin');
  const active=this.querySelectorAll('.sp-stage > .sp-portrait')[this.i];
  $(this,'.sp-heading').textContent=this.i===1 ? tx('ramtin') : active?.querySelector('figcaption')?.textContent || 'shaki007';
  $(this,'.sp-kicker').textContent=tx('profiles');
  for (const [selector,k] of [['[data-next]','other'],['[data-pause]',this.paused?'play':'pause']]) {
   const b=$(this,selector); b.setAttribute('aria-label',tx(k)); b.title=tx(k);
  }
  $(this,'[data-pause]').setAttribute('aria-pressed',String(this.paused));
  $(this,'[data-shape]').setAttribute('d',this.paused?'M4 2l10 6-10 6z':'M4 3h3v10H4zM9 3h3v10H9z');
 }
 change(i) {
  const frames=this.querySelectorAll('.sp-stage > .sp-portrait');
  if (!frames.length) return;
  this.i=i%frames.length; this.dataset.current=String(this.i);
  frames.forEach((f,j) => {
   const front=this.i===j; f.setAttribute('aria-hidden',String(!front));
   if (frames.length!==3) return; // Leave the approved two-profile styling untouched.
   const incoming=j===(this.i+1)%3;
   f.style.transform=front?'translateX(-50%)':`translateX(${incoming?'-109%':'9%'}) translateY(8%) scale(.73)`;
   f.style.opacity=front?'1':'.31'; f.style.filter=front?'none':'saturate(.6)'; f.style.zIndex=front?'2':'1';
  });
  if (frames.length===3) this.querySelectorAll('.sp-bars > i').forEach((bar,j) => {
   const on=this.i===j; bar.style.width=on?'23px':'9px'; bar.style.backgroundColor=on?'#31614e':'#bdc9c0';
  });
  this.labels();
 }
 next() { this.change(this.i+1); }
 schedule() {
  clearInterval(this.timer);
  if (!this.paused && !document.hidden && this.isConnected) this.timer=setInterval(() => this.next(),3000);
 }
 disconnectedCallback() { clearInterval(this.timer); this.abort?.abort(); this.abort=null; this.obs?.disconnect(); }
}
let dataPromise;async function dataset(){if(!dataPromise){let inline=document.getElementById('ia-offline-data');dataPromise=(inline?Promise.resolve(JSON.parse(inline.textContent)):fetch(new URL('iran-data.json?v=1',base)).then(r=>{if(!r.ok)throw Error('atlas');return r.json()})).catch(e=>{dataPromise=null;throw e;});}return dataPromise;}
const SV='http://www.w3.org/2000/svg';function svg(tag,attr={},content){let n=document.createElementNS(SV,tag);for(const [k,v] of Object.entries(attr))if(v!=null)n.setAttribute(k,String(v));if(content!=null)n.textContent=content;return n;}
const shade=['#b9ceae','#c6d6b4','#c6d2b5','#a9c7ad','#cfdbc2','#b9d0bb'];const seas=[['sea1',416,76],['sea2',405,710],['sea3',748,787]];
function fit(raw,ratio,padding,minW){let [x,y,w,h]=raw;let cx=x+w/2,cy=y+h/2;w=Math.max(minW,w*(1+padding),h*(1+padding)*ratio);h=w/ratio;return [cx-w/2,cy-h/2,w,h];}
function unionBox(a,b){if(!a)return b;if(!b)return a;let x=Math.min(a[0],b[0]),y=Math.min(a[1],b[1]);return [x,y,Math.max(a[0]+a[2],b[0]+b[2])-x,Math.max(a[1]+a[3],b[1]+b[3])-y];}
class Atlas extends HTMLElement{
 connectedCallback(){queueMicrotask(()=>{if(!this.isConnected||this.ab||!$(this,'.ia-scene'))return;this.ab=new AbortController();this.shell();this.obs=watchLang(()=>{if(this.ready)this.render(true);else this.shell();});this.s={p:'',c:'',id:'',q:'',limit:40};const load=()=>this.mount();if('IntersectionObserver'in window){this.io=new IntersectionObserver(es=>{if(es.some(x=>x.isIntersecting)){this.io.disconnect();load();}},{rootMargin:'550px'});this.io.observe(this);}else load();this.addEventListener('focusin',load,{signal:this.ab.signal});});}
 async mount(){if(this.ready||this.busy||!this.isConnected)return;this.busy=true;let current=this.ab;try{this.d=await dataset();if(!this.isConnected||this.ab!==current)return;
 this.prs=Object.keys(this.d.p).sort((a,b)=>sortBy(this.d.p[a].n,this.d.p[b].n));this.cos=Object.keys(this.d.c).sort((a,b)=>sortBy(this.d.c[a].n,this.d.c[b].n));this.ts=this.d.towns.slice().sort((a,b)=>sortBy(a[1],b[1])||sortBy(this.d.p[a[2]].n,this.d.p[b[2]].n)||String(a[0]).localeCompare(String(b[0])));this.byID=new Map(this.ts.map(t=>[t[0],t]));this.ts.forEach(t=>{t._keys=[t[1],...(this.d.aliases[t[0]]||[]),...(this.d.latin?.[t[0]]||[]),...cityAliases(t[0])].map(fold)});this.pcount={};this.ccount={};for(let t of this.ts){this.pcount[t[2]]=(this.pcount[t[2]]||0)+1;this.ccount[t[3]]=(this.ccount[t[3]]||0)+1;}
 let sig=current.signal;$(this,'[data-locate]').addEventListener('click',()=>{let chart=$(this,'.ia-chartbox');chart.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});chart.focus({preventScroll:true});},{signal:sig});let q=$(this,'#ia-q');q.addEventListener('input',()=>{this.s.q=q.value;this.s.limit=40;this.list();},{signal:sig});q.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();q.value='';this.s.q='';this.list();}else if(e.key==='Enter'&&fold(q.value)){let hits=this.matches();if(hits.length===1||(hits[0]?._keys.includes(fold(q.value))&&!hits[1]?._keys.includes(fold(q.value)))){if(hits[0]){e.preventDefault();this.choose('t',hits[0][0]);}}}},{signal:sig});
 $(this,'#ia-p').addEventListener('change',e=>this.choose('p',e.target.value),{signal:sig});$(this,'#ia-c').addEventListener('change',e=>this.choose('c',e.target.value),{signal:sig});$(this,'.ia-reset').addEventListener('click',()=>this.choose('p',''),{signal:sig});
 $(this,'#ia-list').addEventListener('click',e=>{let b=e.target.closest('button');if(!b)return;if(b.dataset.kind==='more'){let keep=$(this,'#ia-list').scrollTop;let old=this.s.limit;this.s.limit+=40;this.list();const list=$(this,'#ia-list');list.scrollTop=keep;list.children[old]?.focus({preventScroll:true});}else if(b.dataset.kind)this.choose(b.dataset.kind,b.dataset.key);},{signal:sig});
 this.pic=svg('svg',{class:'ia-svg',role:'img',preserveAspectRatio:'xMidYMid meet'});this.pic.addEventListener('click',e=>{let trg=e.target.closest('[data-kind]');if(trg)this.choose(trg.dataset.kind,trg.dataset.key);},{signal:sig});$(this,'.ia-scene').insertBefore(this.pic,$(this,'.ia-north'));$(this,'.ia-cover').hidden=true;$(this,'.ia-retry')?.remove();this.dataset.ready='1';this.ready=true;this.render(true);
 if('ResizeObserver'in window){this.resize=new ResizeObserver(()=>{if(this.ready&&this.isConnected)this.map();});this.resize.observe($(this,'.ia-scene'));}
 }catch(e){if(this.isConnected&&this.ab===current){this.ready=false;this.removeAttribute('data-ready');$(this,'.ia-cover').hidden=false;this.pic?.remove();let bt=$(this,'.ia-retry');if(!bt){bt=el('button','ia-more ia-retry',text('retry'));bt.type='button';$(this,'.ia-side').append(bt);bt.addEventListener('click',()=>this.mount(),{signal:current.signal});}$(this,'.ia-layout-hint').textContent=text('error');}}
 finally{if(this.ab===current)this.busy=false;}}
 disconnectedCallback(){this.io?.disconnect();this.obs?.disconnect();this.resize?.disconnect();this.ab?.abort();this.ab=null;this.ready=this.busy=false;this.pic?.remove();this.removeAttribute('data-ready');const i=$(this,'.ia-cover');if(i)i.hidden=false;}
 choose(k,v){const s=this.s;if(k==='p'){s.p=v;s.c='';s.id='';}else if(k==='c'){s.c=v;s.id='';if(v)s.p=this.d.c[v].p;}else{let t=this.byID.get(v);if(!t)return;s.id=t[0];s.c=String(t[3]);s.p=t[2];}s.q='';s.limit=40;$(this,'#ia-q').value='';this.render(false);}
 pn(k){let r=this.d.p[k];return provinceLabel(k,r.n,lang());}
 tn(t){return townLabel(t[0],t[1],lang());}
 cn(k){return countyLabel(k,this.d.c[k].n,lang());}
 shell(){const l=lang();this.dir=l==='fa'?'rtl':'ltr';this.lang=l;
  for(const n of this.querySelectorAll('[data-k]'))n.textContent=text(n.dataset.k);
  $(this,'#ia-q').placeholder=text('placeholder');$(this,'.ia-place').textContent=text('country');$(this,'#ia-list-title').textContent=text('provinces');
  for(const [k,v,n] of [['p',31,'provinces'],['c',484,'counties'],['t',1459,'towns']])$(this,'[data-stat="'+k+'"]').textContent=num(v)+' '+text(l==='fa'?{p:'province',c:'county',t:'town'}[k]:n);
  const retry=$(this,'.ia-retry');if(retry){retry.textContent=text('retry');$(this,'.ia-layout-hint').textContent=text('error');}}
 render(relabel){let l=lang(),s=this.s;if(relabel)this.shell();
 const select=(selector,items,blank,value)=>{const sel=$(this,selector),frag=document.createDocumentFragment();for(let [k,n] of [['',text(blank)],...items]){let opt=document.createElement('option');opt.value=k;opt.textContent=n;frag.append(opt);}sel.replaceChildren(frag);sel.value=value;};
 select('#ia-p',this.prs.map(k=>[k,this.pn(k)]),'allp',s.p);select('#ia-c',this.cos.filter(k=>this.d.c[k].p===s.p).map(k=>[k,this.cn(k)]),'allc',s.c);$(this,'#ia-c').disabled=!s.p;$(this,'.ia-reset').disabled=!s.p&&!s.q;const t=this.byID.get(s.id),name=t?this.tn(t):s.c?this.cn(s.c):s.p?this.pn(s.p):text('country');$(this,'.ia-place').textContent=name;$(this,'[data-k="bound"]').textContent=s.p?({fa:'مرز شهرستان',en:'County boundary',ru:'Граница шахрестана',zh:'县界',ko:'군 경계'}[l]):text('bound');const locate=$(this,'[data-locate]');locate.hidden=!s.id;locate.textContent={fa:'دیدن روی نقشه ↑',en:'Show on map ↑',ru:'Показать на карте ↑',zh:'在地图上查看 ↑',ko:'지도에서 보기 ↑'}[l];
 let summary=t?[this.pn(s.p),text('county')+' '+this.cn(s.c),text('district')+' '+areaLabel(t[4],l),this.tn(t)].join(' › '):s.c?this.pn(s.p)+' › '+this.cn(s.c):s.p?this.pn(s.p):'';if(s.c&&!this.d.c[s.c].path)summary+=(summary?' · ':'')+text('noborder');$(this,'#ia-readout').textContent=summary;
 const zones=$(this,'.ia-zones');zones.hidden=!t?.[6]?.length;zones.open=false;$(zones,'p').textContent=t?t[6].slice().sort(sortBy).map(v=>zoneLabel(v,l)).join(l==='fa'?'، ':l==='zh'?'、':', '):'';this.list();this.map();}
 matches(){let q=fold(this.s.q);if(!q)return [];return this.ts.filter(t=>t._keys.some(k=>k.includes(q))).sort((a,b)=>{const rank=x=>Math.min(...x._keys.map(k=>k===q?0:k.startsWith(q)?1:2));return rank(a)-rank(b);});}
 list(){let l=lang(),s=this.s,kind,arr,ttl;const row=(kind,k,name,extra)=>({kind,k,name,extra});if(fold(s.q)){kind='t';ttl='results';arr=this.matches().map(t=>row('t',t[0],this.tn(t),this.pn(t[2])+' · '+this.cn(t[3])));}else if(s.c){kind='t';ttl='towns';arr=this.ts.filter(t=>String(t[3])===s.c).map(t=>row('t',t[0],this.tn(t),text('district')+' '+areaLabel(t[4],l)));}else if(s.p){kind='c';ttl='counties';arr=this.cos.filter(k=>this.d.c[k].p===s.p).map(k=>row('c',k,this.cn(k),num(this.ccount[k]||0)+' '+text('town')));}else{kind='p';ttl='provinces';arr=this.prs.map(k=>row('p',k,this.pn(k),num(this.pcount[k])+' '+text('town')));}$(this,'#ia-list-title').textContent=text(ttl);$(this,'#ia-count').textContent=num(arr.length);$(this,'.ia-reset').disabled=!s.p&&!s.q;let list=$(this,'#ia-list'),frag=document.createDocumentFragment();for(let r of arr.slice(0,s.limit)){let b=el('button','ia-item');b.type='button';b.dataset.kind=r.kind;b.dataset.key=r.k;b.setAttribute('aria-pressed',String(r.kind==='t'&&s.id===r.k));b.append(el('b','',r.name),el('small','',r.extra));frag.append(b);}if(arr.length>s.limit){let b=el('button','ia-more',text('more'));b.type='button';b.dataset.kind='more';frag.append(b);}if(!arr.length)frag.append(el('p','ia-no',text('none')));list.replaceChildren(frag);list.scrollTop=0;}
 map(){let {s,d}=this,l=lang(),scene=$(this,'.ia-scene'),size=scene.getBoundingClientRect(),W=Math.max(245,size.width||500),H=Math.max(210,size.height||400),ratio=W/H;let ts=s.p?this.ts.filter(t=>t[2]===s.p&&(!s.c||String(t[3])===s.c)):[];let bb=s.c?d.c[s.c].b:s.p?d.p[s.p].b:null;if(s.c||s.p)for(let t of ts)if(t[5])bb=unionBox(bb,[...t[5],0,0]);let area=bb?fit(bb,ratio,.23,s.c?28:56):fit([34,14,843,795],ratio,.04,0);let [left,top,width,height]=area,unit=width/W;this.pic.setAttribute('viewBox',area.join(' '));this.pic.setAttribute('aria-label',text('atlas')+' · '+$(this,'.ia-place').textContent);let f=document.createDocumentFragment();let defs=svg('defs'),pattern=svg('pattern',{id:'ia-grid',x:0,y:0,width:80,height:80,patternUnits:'userSpaceOnUse'});pattern.append(svg('path',{d:'M80 0H0V80',fill:'none',stroke:'#d4d3c2','stroke-width':.7,'vector-effect':'non-scaling-stroke'}));defs.append(pattern);f.append(defs,svg('rect',{x:left,y:top,width,height,fill:'#edeade'}),svg('rect',{x:left,y:top,width,height,fill:'url(#ia-grid)'}));
 for(let k of this.prs){let r=d.p[k];let p=svg('path',{d:r.path,class:'ia-province',fill:(!s.p||k===s.p)?shade[(+k)%shade.length]:'#e2e7d7','data-kind':'p','data-key':k});p.append(svg('title',{},this.pn(k)));f.append(p);}
 if(s.p){let g=svg('g');for(let k of this.cos){let r=d.c[k];if(r.p!==s.p||!r.path)continue;let p=svg('path',{d:r.path,class:'ia-county'+(k===s.c?' is-current':''),'data-kind':'c','data-key':k});p.append(svg('title',{},this.cn(k)));g.append(p);}f.append(g);}
 f.append(svg('path',{d:d.water,fill:'#b4d8d8',stroke:'#88b4b5','stroke-width':.6,'vector-effect':'non-scaling-stroke','pointer-events':'none'}));
 let used=[];const put=(v,x,y,px,cl,force=false)=>{let cx=(x-left)/unit,cy=(y-top)/unit;const w=Math.max(25,[...v].length*px*(l==='fa'?.53:.54)),h=px*1.35,r=[cx-w/2-2,cy-h/2,cx+w/2+2,cy+h/2];if(r[0]<1||r[1]<1||r[2]>W-1||r[3]>H-1||(!force&&used.some(a=>r[0]<a[2]&&r[2]>a[0]&&r[1]<a[3]&&r[3]>a[1])))return;used.push(r);f.append(svg('text',{x,y,class:cl,'font-size':(px*unit).toFixed(3),'stroke-width':(2.2*unit).toFixed(3),direction:l==='fa'?'rtl':'ltr'},v));};
 if(!s.p){for(let [k,x,y] of seas)put(text(k),x,y,W<450?11:13,'ia-watername',true);const priority=['07','08','09','06','23','03','10','11','29','20','21','01','27','25','22','05','12','15','04','24','26','19','13','18','17','30','16','14','02','28','00'];for(let k of priority){let r=d.p[k];put(this.pn(k),...r.a,W<430?9:11,'ia-plabel');}}
 else{for(let [k,x,y] of seas)put(text(k),x,y,11,'ia-watername');let picked=this.byID.get(s.id);let points=[...ts.filter(t=>t!==picked),...(picked?[picked]:[])];for(let t of points){if(!t[5])continue;let [x,y]=t[5],on=t===picked;let g=svg('g',{class:'ia-pin'+(on?' is-current':''),'data-kind':'t','data-key':t[0]});g.append(svg('title',{},this.tn(t)+' · '+this.cn(t[3])));if(on)g.append(svg('circle',{cx:x,cy:y,r:9*unit,fill:'#e5aa69','fill-opacity':.48}));g.append(svg('circle',{cx:x,cy:y,r:(s.c?7:4.5)*unit,fill:'transparent'}),svg('circle',{cx:x,cy:y,r:(on?4.2:s.c?3.2:2)*unit,class:'ia-dot'}));f.append(g);}if(picked)put(this.tn(picked),picked[5][0],picked[5][1]-15*unit,13,'ia-citylabel',true);if(s.c)for(let t of ts)if(t!==picked&&t[5])put(this.tn(t),t[5][0],t[5][1]+12*unit,10,'ia-plabel');}
 this.pic.replaceChildren(f);}
}
if(!customElements.get('shaki-profiles'))customElements.define('shaki-profiles',Profiles);
if(!customElements.get('shaki-iran-atlas'))customElements.define('shaki-iran-atlas',Atlas);
