export const langs=['fa','en','ru','zh','ko'];
export const normLang=x=>langs.includes(x)?x:'fa';
export function siteLang(){try{return normLang(localStorage.getItem('site_lang')||document.documentElement.lang);}catch{return normLang(document.documentElement.lang);}}
export const navCopy={
 fa:['ایجاد یا ورود به حساب کاربری','خانه','فضای مجازی','دسته‌بندی نظام','حساب من','تکمیل پروفایل','ویرایش پروفایل'],
 en:['Create an account or sign in','Home','Social space','System categories','My account','Complete your profile','Edit profile'],
 ru:['Создать аккаунт или войти','Главная','Социальное пространство','Категории системы','Мой аккаунт','Заполнить профиль','Редактировать профиль'],
 zh:['注册或登录账户','首页','社交空间','系统分类','我的账户','完善个人资料','编辑个人资料'],
 ko:['계정 만들기 또는 로그인','홈','소셜 공간','시스템 카테고리','내 계정','프로필 완성','프로필 편집']
};
export const parts=['home','social','categories'];
export const paths={person:'M20 21v-2a5 5 0 0 0-5-5H9a5 5 0 0 0-5 5v2 M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',home:'M3 10.5 12 3l9 7.5 M5.5 9.5V21h5v-6h3v6h5V9.5',social:'M21 11a8 8 0 0 1-8 8H8l-5 3 1.5-6A8 8 0 1 1 21 11 M8 10h8 M8 13h5',categories:'M3 4h7v7H3z M14 4h7v7h-7z M3 15h7v6H3z M14 15h7v6h-7z',lock:'M6 10h12v11H6z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',arrow:'M4 12h16 M14 6l6 6-6 6',camera:'M3 8h4l2-3h6l2 3h4v12H3z M16 14a4 4 0 1 1-8 0 4 4 0 0 1 8 0',pin:'M19 10c0 5-7 11-7 11s-7-6-7-11a7 7 0 1 1 14 0z M14 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0',shield:'M12 2l8 4v6c0 4-4 8-8 10-4-2-8-6-8-10V6l8-4z M8 12l3 3 5-6'};
export function icon(id){const ns='http://www.w3.org/2000/svg',s=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');for(const [k,v] of Object.entries({viewBox:'0 0 24 24',width:'20',height:'20',fill:'none',stroke:'currentColor','stroke-width':'1.65','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false'}))s.setAttribute(k,v);p.setAttribute('d',paths[id]);s.append(p);return s;}
export function avatar(node,p){node.replaceChildren();if(p?.photo&&typeof p.photo==='string'&&p.photo.length<=45056&&/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(p.photo)){const im=new Image();im.alt='';im.src='data:image/jpeg;base64,'+p.photo;node.append(im);}else if(p?.name){node.textContent=Array.from(p.name.trim())[0]||'•';}else node.append(icon('person'));}
export async function api(action,method='GET',body,tag){const ctrl=new AbortController(),t=setTimeout(()=>ctrl.abort(),10000);try{const headers={'Accept':'application/json'};if(body!==undefined)headers['Content-Type']='application/json';if(tag)headers['X-Shaki-Session']=tag;const r=await fetch('/api/account/'+action,{method,credentials:'same-origin',cache:'no-store',redirect:'error',signal:ctrl.signal,headers,body:body===undefined?undefined:JSON.stringify(body)});const j=(r.headers.get('content-type')||'').includes('application/json')?await r.json():{};if(!r.ok||!Object.keys(j).length){const error=new Error(j.error||'unavailable');error.status=r.status;throw error;}return j;}finally{clearTimeout(t);}}
export function hint(){return document.cookie.split(';').some(x=>x.trim()==='__Host-shaki-member=1');}
export function link(label,href,id){const a=document.createElement('a');a.href=href;a.append(icon(id),document.createTextNode(label));return a;}
