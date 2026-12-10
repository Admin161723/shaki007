local z=ARGV[1]; local op=ARGV[2]; local me=ARGV[3]; local a=cjson.decode(ARGV[4]); local tm=tonumber(ARGV[5]); local who=a.who or ''; local id=a.id or ''; local cursor=tonumber(a.cursor) or 0
local function K(kind,v) return z..kind..':'..v end
local function call(...) return redis.call(...) end
local function yes(v) return v=='1' end
local function bit(v) if v then return '1' else return '0' end end
local function err(n,c) return cjson.encode({status=n,error=c}) end
local function enc(o) return cjson.encode(o) end
local function h(kind,v,field) return call('HGET',K(kind,v),field) end
local function has(kind,v,item) return call('ZSCORE',K(kind,v),item)~=false end
local function cnt(kind,v) return call('ZCARD',K(kind,v)) end
local function seq() return call('INCR',z..'sequence') end
local function put(kind,v,item,s) return call('ZADD',K(kind,v),s,item) end
local function del(kind,v,item) return call('ZREM',K(kind,v),item) end
local function page(kind,v,num) local bound=cursor>0 and '('..tostring(cursor) or '+inf';return call('ZREVRANGEBYSCORE',K(kind,v),bound,'-inf','WITHSCORES','LIMIT',0,num*2+1) end
local creator=call('GET',z..'creator')
if string.sub(op,1,5)=='admin' and (me=='' or me~=creator) then return err(403,'denied') end
local function inactive(v) return v~='' and h('guard',v,'state')~=false end
local function role(v) if creator==v then return 'creator' elseif yes(h('u',v,'verified')) then return 'verified' end;return '' end
local function ranked(v,n) return tonumber(n)+(role(v)~='' and 1099511627776 or 0) end
local function off(v,u) return inactive(v) or inactive(u) or has('block',v,u) or has('block',u,v) end
local function member(v) return h('u',v,'name')~=false end
local function visible(v,u) return member(v) and not off(v,u) and (v==u or not yes(h('u',v,'private')) or has('fans',v,u)) end
local function mutual(v,u) return v~=u and not off(v,u) and has('fans',v,u) and has('fans',u,v) end
local function mayDM(v,u) return mutual(v,u) and yes(h('u',u,'dm')) end
local function mini(v) return {id=v,role=role(v),story=visible(v,me) and tonumber(h('u',v,'storyUntil') or 0)>tm or false,name=h('u',v,'name') or '',photo=yes(h('u',v,'photo')),private=yes(h('u',v,'private'))} end
local function info(v) local m=mini(v);m.handle=h('look',v,'handle') or '';m.cover=visible(v,me) and call('HEXISTS',K('look',v),'cover')==1 or false;m.bio=h('u',v,'bio') or '';m.posts=cnt('own',v);m.followers=cnt('fans',v);m.following=cnt('subs',v);m.mine=v==me;m.visible=visible(v,me);m.followed=has('fans',v,me);m.requested=has('req',v,me);m.canDM=mayDM(me,v);if m.mine then m.web=yes(h('u',v,'web')) and not m.private;m.dm=yes(h('u',v,'dm'));m.requests=cnt('req',v) end;return m end
local function personList(kind,v,num,filter) local data=page(kind,v,num);local rows={};local pos=0;local scanned=0;for i=1,#data,2 do local u=data[i];scanned=i+1;pos=tonumber(data[i+1]);if not off(me,u) and (not filter or filter(u)) then rows[#rows+1]=mini(u) end;if #rows>=num then break end end;return {items=rows,next=(pos>0 and (scanned<#data or #data>=(num*2+1)*2)) and pos or 0} end
local function getpost(p,u) local raw=call('GET',K('post',p));if not raw then return nil end;local r=cjson.decode(raw);if not visible(r.owner,u) then return nil end;return r end
local function postview(p) local r=getpost(p,me);if not r then return nil end;local m={id=p,owner=mini(r.owner),mine=r.owner==me,kind=r.kind,caption=r.caption,flags=r.flags,at=r.at,liked=has('liked',p,me),saved=has('savedby',p,me)};if r.flags.counts then m.counts={views=cnt('views',p),likes=cnt('liked',p),saves=cnt('savedby',p),comments=cnt('voices',p),shares=cnt('sharedby',p)} end;return m end
local function posts(kind,v) local data=page(kind,v,8);local rows={};local pos=0;local scanned=0;for i=1,#data,2 do pos=tonumber(data[i+1]);scanned=i+1;local p=postview(data[i]);if p then rows[#rows+1]=p end;if #rows>=8 then break end end;return {items=rows,next=(pos>0 and (scanned<#data or #data>=34)) and pos or 0} end
local function limited(label,max,ttl) local key=K('rate',me..':'..label);local n=call('INCR',key);if n==1 then call('EXPIRE',key,ttl) end;return n>max end
local function chatkey(u,v) if u<v then return u..':'..v else return v..':'..u end end
local function webok(v) return member(v) and not inactive(v) and yes(h('u',v,'web')) and not yes(h('u',v,'private')) end
local function storyrows(v) local items={};local ids=call('ZRANGE',K('stories',v),0,-1);for _,sid in ipairs(ids) do local raw=call('GET',K('asset',sid));if raw then local m=cjson.decode(raw);if m.scope=='story' and m.untilAt>tm and m.owner==v then items[#items+1]={id=sid,owner=mini(v),kind=m.mime,at=m.at,untilAt=m.untilAt,caption=m.caption} end end end;return {items=items,next=0} end
-- Within the followed/self and discovery groups, featured members precede recent regular stories.
local function tray()
 local key=K('tray','all');local tmp=K('trayTemp',me);local span=4398046511104;local first=cursor==0 or cursor>=span;local start=first and (cursor>0 and cursor-span or 0) or cursor;local out={}
 if first then call('ZINTERSTORE',tmp,2,key,K('subs',me),'WEIGHTS',1,0);local mine=call('ZSCORE',key,me);if mine then call('ZADD',tmp,mine,me) end;call('EXPIRE',tmp,20) end
 for phase=(first and 1 or 2),2 do local ds=call('ZREVRANGEBYSCORE',phase==1 and tmp or key,start>0 and '('..tostring(start) or '+inf','-inf','WITHSCORES','LIMIT',0,65);local n=math.min(#ds,128);for i=1,n,2 do local v=ds[i];if (phase==1 or (v~=me and not has('subs',me,v))) and visible(v,me) and tonumber(h('u',v,'storyUntil') or 0)>tm then out[#out+1]=mini(v) end;if #out>=18 or i+1==n and #ds>n then local nx=tonumber(ds[i+1])+(phase==1 and span or 0);call('DEL',tmp);return {items=out,next=nx} end end;start=0 end;call('DEL',tmp);return {items=out,next=0} end
local function trash(id,mime) call('ZADD',z..'garbage',tm,id..'|'..mime) end
local function dropPost(pid,author) local raw=call('GET',K('post',pid));if raw then local r=cjson.decode(raw);if r.owner~=author then return false end;trash(pid,r.kind) end;del('own',author,pid);del('feed','all',pid);if cnt('savedby',pid)>0 then call('RENAME',K('savedby',pid),K('orphanSaves',pid));put('orphans','queue',pid,seq()) end;for _,k in ipairs({'post','liked','savedby','views','voices','comments','sharedby'}) do call('DEL',K(k,pid)) end;return true end
local function dropAsset(pid) local raw=call('GET',K('asset',pid));if not raw then return end;local r=cjson.decode(raw);trash(pid,r.mime);del('uploadsOf',r.owner,pid);if r.peer then del('uploadsOf',r.peer,pid) end;if r.scope=='story' then del('stories',r.owner,pid);if cnt('stories',r.owner)==0 then del('tray','all',r.owner);if member(r.owner) then call('HDEL',K('u',r.owner),'storyUntil') end end end;call('DEL',K('asset',pid));call('ZREM',z..'expires',pid) end
if op=='expireAssets' then local orphan=call('ZRANGE',K('orphans','queue'),0,0)[1];if orphan then local users=call('ZRANGE',K('orphanSaves',orphan),0,31);for _,v in ipairs(users) do del('bookmarks',v,orphan);del('orphanSaves',orphan,v) end;if #users<32 then del('orphans','queue',orphan) end end;local ids=call('ZRANGEBYSCORE',z..'expires','-inf',tm,'LIMIT',0,8);for _,pid in ipairs(ids) do dropAsset(pid);call('ZREM',z..'expires',pid) end;return enc({ok=true}) end
if op=='webIndex' then return enc(personList('web','all',20,webok)) end
if op=='webCount' then return enc({count=cnt('web','all')}) end
if op=='webMap' then local publicPosts={};local ids=call('ZREVRANGE',K('web','all'),a.offset,a.offset+99);local rows={};for _,v in ipairs(ids) do if webok(v) then rows[#rows+1]=v;for _,pid in ipairs(call('ZREVRANGE',K('own',v),0,7)) do publicPosts[#publicPosts+1]=pid end end end;return enc({items=rows,links=publicPosts}) end
if op=='webUser' or op=='webAvatar' or op=='webCover' then if not webok(who) then return err(404,'gone') end;if op=='webCover' then return enc({photo=h('look',who,'cover') or ''}) end;if op=='webAvatar' then return enc({photo=call('GET',K('pic',who)) or ''}) end;local x=posts('own',who);x.user=info(who);x.stories=storyrows(who).items;return enc(x) end
if op=='webPost' or op=='webMedia' then local r=getpost(id,'');if not r or not webok(r.owner) then return err(404,'gone') end;if op=='webMedia' then return enc({mime=r.kind}) end;return enc({post={id=id,kind=r.kind,caption=r.caption,owner=mini(r.owner)}}) end
if op=='webStory' then local raw=call('GET',K('asset',id));if raw then local r=cjson.decode(raw);if r.scope=='story' and r.untilAt>tm and webok(r.owner) then return enc({mime=r.mime}) end end;return err(404,'gone') end
if op=='adminSummaries' then local out={};for _,v in ipairs(a.ids) do out[v]={role=role(v),joined=member(v),handle=h('look',v,'handle') or '',status=h('guard',v,'state') or 'active',posts=cnt('own',v)} end;return enc(out) end
if op=='adminSync' then if h('guard',who,'state')=='deleted' then return err(410,'gone') end;if member(who) then call('HSET',K('u',who),'name',a.name,'bio',a.bio,'photo',bit(a.photo~=''));if a.photo~='' then call('SET',K('pic',who),a.photo) else call('DEL',K('pic',who)) end end;return enc({ok=true}) end
if op=='adminLook' then if h('guard',who,'state')=='deleted' then return err(410,'gone') end;local old=h('look',who,'handle');local owner=call('HGET',z..'handles',a.handle);if a.handle~='' and owner and owner~=who then return err(409,'taken') end;if old and old~=a.handle then call('HDEL',z..'handles',old) end;if a.handle~='' then call('HSET',z..'handles',a.handle,who);call('HSET',K('look',who),'handle',a.handle) else call('HDEL',K('look',who),'handle') end;if a.cover=='' then call('HDEL',K('look',who),'cover') else call('HSET',K('look',who),'cover',a.cover) end;return enc({ok=true}) end
if op=='adminState' then return enc({user=member(who) and info(who) or {id=who,role=role(who)},handle=h('look',who,'handle') or '',cover=h('look',who,'cover') or '',status=h('guard',who,'state') or 'active'}) end
if op=='adminPosts' then local rs={};local d=page('own',who,12);local last=0;for i=1,math.min(24,#d),2 do last=tonumber(d[i+1]);local raw=call('GET',K('post',d[i]));if raw then local r=cjson.decode(raw);rs[#rs+1]={id=d[i],caption=r.caption,at=r.at,kind=r.kind} end end;return enc({items=rs,next=#d>24 and last or 0}) end
if op=='adminReports' then local rs={};local d=page('reports','all',16);local last=0;for i=1,math.min(32,#d),2 do last=tonumber(d[i+1]);local raw=call('GET',K('report',d[i]));if raw then local r=cjson.decode(raw);r.from=mini(r.from);r.target=mini(r.target);r.from.uid=call('HGET',z..'known',r.from.id) or nil;r.target.uid=call('HGET',z..'known',r.target.id) or nil;rs[#rs+1]=r end end;return enc({items=rs,next=#d>32 and last or 0}) end
if op=='adminReport' then local raw=call('GET',K('report',id));if not raw then return err(404,'gone') end;if a.status=='delete' then call('DEL',K('report',id));del('reports','all',id) else local r=cjson.decode(raw);r.status=a.status;call('SET',K('report',id),enc(r)) end;return enc({ok=true}) end
if op=='adminDrop' then if not has('own',who,id) or not dropPost(id,who) then return err(404,'gone') end;return enc({ok=true}) end
if op=='founderRank' then if me=='' or me~=creator then return err(403,'denied') end;if not call('GET',z..'founderIndexed') then call('SET',z..'founderIndexed','1');put('rank','queue',me,seq());call('SET',K('rankNext',me),'0') end;return enc({ok=true}) end
if op=='adminRank' or op=='rankStep' then
 if op=='adminRank' and (who==creator or inactive(who)) then return err(403,'denied') end;if op=='adminRank' then call('HSET',K('u',who),'verified',bit(a.on));put('rank','queue',who,seq());cursor=0 else cursor=tonumber(call('GET',K('rankNext',who)) or 0) end
 local d=page('own',who,40);local last=0;for i=1,math.min(80,#d),2 do last=tonumber(d[i+1]);put('feed','all',d[i],ranked(who,last)) end
 for _,kind in ipairs({'tray','web'}) do local val=call('ZSCORE',K(kind,'all'),who);if val then put(kind,'all',who,ranked(who,tonumber(val)%1099511627776)) end end
 if #d>80 then call('SET',K('rankNext',who),last) else del('rank','queue',who);call('DEL',K('rankNext',who)) end;return enc({ok=true,next=#d>80 and last or 0}) end
if op=='adminGuard' then if who==creator then return err(403,'denied') end;local state=h('guard',who,'state');if state=='deleted' then return err(410,'gone') end;call('HINCRBY',K('guard',who),'epoch',1);if a.status=='active' then call('HDEL',K('guard',who),'state') else call('HSET',K('guard',who),'state',a.status);if a.status=='deleted' then call('HDEL',z..'known',who);local old=h('look',who,'handle');if old then call('HDEL',z..'handles',old) end;call('DEL',K('look',who),K('rankNext',who));del('rank','queue',who);put('sessionScans','queue',a.uid,seq());del('members','all',who);del('web','all',who);del('tray','all',who);call('DEL',K('pic',who),K('u',who));put('purge','queue',who,seq());call('HSET',K('job',who),'phase','posts') end end;return enc({ok=true}) end
if op=='purgeStep' then
 if h('guard',who,'state')~='deleted' then return err(404,'gone') end;local job=K('job',who);local phase=h('job',who,'phase');if not phase then return enc({done=true}) end
 if phase=='posts' or phase=='assets' then local ix=phase=='posts' and 'own' or 'uploadsOf';local ids=call('ZRANGE',K(ix,who),0,15);for _,p in ipairs(ids) do if phase=='posts' then dropPost(p,who) else dropAsset(p);del(ix,who,p) end end;if #ids<16 then call('HSET',job,'phase',phase=='posts' and 'assets' or 'scan','cursor','0') end
 elseif phase=='scan' then local d=call('SCAN',h('job',who,'cursor') or '0','MATCH',z..'*','COUNT',48);for _,key in ipairs(d[2]) do local k,v=string.match(string.sub(key,#z+1),'^([^:]+):(.+)$');if k=='thread' and (string.sub(v,1,44)==who..':' or string.sub(v,-44)==':'..who) then call('UNLINK',key)
 elseif k=='draft' or k=='report' then local raw=call('GET',key);if raw then local r=cjson.decode(raw);if k=='draft' and (r.owner==who or r.peer==who) then call('DEL',key);trash(v,r.mime);call('ZADD',z..'tempTrash',tm,v..'|'..r.mime) elseif k=='report' and (r.from==who or r.target==who) then del('reports','all',v);call('DEL',key) end end
 elseif k=='rate' and string.sub(v,1,44)==who..':' then call('UNLINK',key)
 elseif k=='comments' then call('SADD',K('purgeComments',who),key)
 elseif k=='fans' or k=='subs' or k=='req' or k=='block' or k=='inbox' or k=='bookmarks' or k=='stories' or k=='liked' or k=='voices' or k=='savedby' or k=='sharedby' or k=='views' then if v==who then call('UNLINK',key) else call('ZREM',key,who) end end end;call('HSET',job,'cursor',d[1]);if d[1]=='0' then call('HSET',job,'phase','comments') end
 else local ck=h('job',who,'ck');if not ck then ck=call('SPOP',K('purgeComments',who));if ck then call('HSET',job,'ck',ck,'cc','0') end end;if ck then local d=call('ZSCAN',ck,h('job',who,'cc') or '0','MATCH','*'..who..'*','COUNT',64);for i=1,#d[2],2 do local m=cjson.decode(d[2][i]);if m.uid==who then call('ZREM',ck,d[2][i]) end end;call('HSET',job,'cc',d[1]);if d[1]=='0' then call('HDEL',job,'ck','cc') end else call('DEL',job,K('purgeComments',who));del('purge','queue',who);return enc({done=true}) end end;return enc({done=false}) end
if a.epoch~=nil and tonumber(h('guard',me,'epoch') or 0)~=tonumber(a.epoch) then return err(403,'account_disabled') end
if op=='syncExisting' then if inactive(me) then return err(403,'account_disabled') end;if not member(me) then return enc({ok=true}) end;op='sync' end
if inactive(me) then return err(403,'account_disabled') end
if op=='start' then if a.uid then call('HSET',z..'known',me,a.uid) end;local joined=member(me);local x={joined=joined,user=joined and info(me) or nil};if joined and a.feed then x.feed=posts('feed','all');x.tray=tray() end;return enc(x) end
if op=='base' then return enc({joined=member(me),user=member(me) and info(me) or nil}) end
if op=='join' or op=='sync' then
 if op=='sync' and not member(me) then return err(403,'join_first') end
 if a.uid then call('HSET',z..'known',me,a.uid) end;local fresh=not member(me);if fresh then call('HSET',K('u',me),'private',bit(a.private~=false),'dm','1');put('members','all',me,seq()) end
 call('HSET',K('u',me),'name',a.name,'bio',a.bio,'photo',bit(a.photo~=''));if a.photo~='' then call('SET',K('pic',me),a.photo) else call('DEL',K('pic',me)) end;return enc({joined=true,user=info(me)})
end
if not member(me) then return err(403,'join_first') end
if op=='prefs' then local web=(not a.private and (a.web==true or (a.web==nil and yes(h('u',me,'web')))));call('HSET',K('u',me),'private',bit(a.private),'dm',bit(a.dm),'web',bit(web));if web then put('web','all',me,ranked(me,seq())) else del('web','all',me) end;return enc({user=info(me)}) end
if op=='profile' or op=='cover' or op=='avatar' or op=='followers' or op=='following' or op=='profilePosts' then
 if who=='' then who=me end;if not member(who) or off(me,who) then return err(404,'gone') end
 if op=='profile' then return enc({user=info(who)}) elseif op=='avatar' then return enc({photo=call('GET',K('pic',who)) or ''}) end
 if not visible(who,me) then return err(403,'private') end
 if op=='cover' then return enc({photo=h('look',who,'cover') or ''}) end;if op=='profilePosts' then return enc(posts('own',who)) end;return enc(personList(op=='followers' and 'fans' or 'subs',who,16))
end
if op=='people' then local q=string.lower(a.q or '');return enc(personList('members','all',20,function(u) return u~=me and (q=='' or string.find(string.lower((h('u',u,'name') or '')..' @'..(h('look',u,'handle') or '')),q,1,true)~=nil) end)) end
if op=='requests' then return enc(personList('req',me,16)) end
if op=='friends' then return enc(personList('subs',me,16,function(u) return mayDM(me,u) end)) end
if op=='follow' or op=='accept' or op=='removeFan' or op=='block' then
 if who==me or not member(who) or off(me,who) then return err(404,'gone') end;if limited('relations',100,3600) then return err(429,'limit') end
 if op=='follow' then
  if not a.on then del('fans',who,me);del('subs',me,who);del('req',who,me)
  elseif not has('fans',who,me) then local s=seq();if yes(h('u',who,'private')) then put('req',who,me,s) else put('fans',who,me,s);put('subs',me,who,s);del('req',who,me) end end
 elseif op=='accept' then if not has('req',me,who) then return err(409,'gone') end;del('req',me,who);if a.on then local s=seq();put('fans',me,who,s);put('subs',who,me,s) end
 elseif op=='removeFan' then del('fans',me,who);del('subs',who,me)
 else put('block',me,who,seq());del('fans',me,who);del('subs',who,me);del('fans',who,me);del('subs',me,who);del('req',me,who);del('req',who,me);return enc({ok=true}) end
 return enc({user=info(who)})
end
if op=='homeDeck' then local x=posts('feed','all');x.tray=tray();return enc(x) end
if op=='tray' then return enc(tray()) end
if op=='stories' then if not visible(who,me) then return err(404,'gone') end;return enc(storyrows(who)) end
if op=='report' then if who==me or not member(who) or off(me,who) then return err(404,'gone') end;if limited('reports',6,86400) then return err(429,'limit') end;call('SET',K('report',a.mid),enc({id=a.mid,from=me,target=who,reason=a.reason,status='open',at=tm}));put('reports','all',a.mid,seq());return enc({ok=true}) end
if op=='screen' then if who=='' then who=me end;if not member(who) or off(me,who) then return err(404,'gone') end;return enc({user=info(who),posts=visible(who,me) and posts('own',who) or nil,recent=me==who and personList('inbox',me,3) or nil}) end
if op=='asset' then local raw=call('GET',K('asset',id));if not raw then return err(404,'gone') end;local r=cjson.decode(raw);if r.scope=='story' and r.untilAt>tm and visible(r.owner,me) then return enc({mime=r.mime}) end;if r.scope=='dm' and (me==r.owner or me==r.peer) and mayDM(r.owner,r.peer) then return enc({mime=r.mime}) end;return err(404,'gone') end
if op=='view' then local p=getpost(id,me);if not p then return err(404,'gone') end;if p.flags.counts then if p.owner~=me then if limited('views',800,3600) then return err(429,'limit') end;call('ZADD',K('views',id),'NX',tm,me) end;return enc({views=cnt('views',id)}) end;return enc({ok=true}) end
if op=='feed' then return enc(posts('feed','all')) elseif op=='saved' then return enc(posts('bookmarks',me)) end
if op=='prepare' then if limited('uploads',8,86400) then return err(429,'limit') end;if a.scope=='dm' and not mayDM(me,who) then return err(403,'friends_only') end;local d={owner=me,mime=a.mime,size=a.size,scope=a.scope or 'post',peer=a.scope=='dm' and who or nil};call('SET',K('draft',id),enc(d),'EX',1800);call('ZADD',z..'stale',tm+86400000,id..'|'..a.mime);return enc({ok=true}) end
if op=='draft' or op=='publish' then
 local existing=getpost(id,me);if existing and existing.owner==me then return enc({done=true,id=id}) end
 local asset=call('GET',K('asset',id));if asset and cjson.decode(asset).owner==me then return enc({done=true,id=id}) end;local raw=call('GET',K('draft',id));if not raw then return err(410,'draft_gone') end;local d=cjson.decode(raw);if d.owner~=me then return err(404,'gone') end;if d.scope=='dm' and not mayDM(me,d.peer) then return err(403,'friends_only') end;if op=='draft' then return enc(d) end
 if d.scope=='story' or d.scope=='dm' then local n=seq();local r={owner=me,scope=d.scope,mime=d.mime,at=tm,peer=d.peer};if d.scope=='story' then r.caption=a.caption;r.untilAt=tm+86400000;call('ZADD',z..'expires',r.untilAt,id);put('stories',me,id,n);put('tray','all',me,ranked(me,n));call('HSET',K('u',me),'storyUntil',r.untilAt) else if limited('messages',90,3600) then return err(429,'limit') end;local peer=d.peer;put('thread',chatkey(me,peer),enc({id=id,from=me,at=tm,asset=id,mime=d.mime,cipher=a.cipher}),n);put('inbox',me,peer,n);put('inbox',peer,me,n);put('uploadsOf',peer,id,n) end;put('uploadsOf',me,id,n);call('SET',K('asset',id),enc(r));call('DEL',K('draft',id));return enc({done=true,id=id}) end
 local s=seq();local row={owner=me,kind=d.mime,caption=a.caption,flags=a.flags,at=tm};call('SET',K('post',id),enc(row));put('own',me,id,s);put('feed','all',id,ranked(me,s));call('DEL',K('draft',id));return enc({id=id,done=true})
end
if op=='post' or op=='media' or op=='reaction' or op=='editPost' or op=='comments' or op=='comment' then
 local p=getpost(id,me);if not p then return err(404,'gone') end
 if op=='post' then return enc({post=postview(id)}) elseif op=='media' then return enc({mime=p.kind}) end
 if op=='editPost' then if p.owner~=me then return err(403,'denied') end;p.flags=a.flags;p.caption=a.caption;call('SET',K('post',id),enc(p));return enc({post=postview(id)}) end
 if op=='reaction' then local like=a.kind=='likes';if a.on and not p.flags[a.kind] then return err(403,'off') end;if limited('react',240,3600) then return err(429,'limit') end
  local index=like and 'liked' or 'savedby';if a.on then if not has(index,id,me) then local s=seq();put(index,id,me,s);if not like then put('bookmarks',me,id,s) end end else del(index,id,me);if not like then del('bookmarks',me,id) end end;return enc({post=postview(id)}) end
 if not p.flags.comments then return err(403,'off') end
 if op=='comment' then if limited('comments',60,3600) then return err(429,'limit') end;local s=seq();put('comments',id,enc({id=a.mid,uid=me,text=a.text,at=tm}),s);put('voices',id,me,s);return enc({post=postview(id)}) end
 local items={};local data=page('comments',id,16);local last=0;for i=1,math.min(32,#data),2 do local c=cjson.decode(data[i]);last=tonumber(data[i+1]);if not off(me,c.uid) then items[#items+1]={id=c.id,owner=mini(c.uid),text=c.text,at=c.at} end end;return enc({items=items,next=#data>32 and last or 0})
end
if op=='inbox' then return enc(personList('inbox',me,18)) end
if op=='chat' or op=='send' or op=='share' then
 if who==me or not member(who) or off(me,who) then return err(404,'gone') end;local pair=chatkey(me,who)
 if op=='chat' then if not has('inbox',me,who) and not mayDM(me,who) then return err(403,'friends_only') end
  local items={};local data=page('thread',pair,24);local last=0;for i=1,math.min(#data,48),2 do local m=cjson.decode(data[i]);last=tonumber(data[i+1]);if m.asset then local ar=call('GET',K('asset',m.asset));local ok=false;if ar then local f=cjson.decode(ar);ok=f.scope=='dm' and mayDM(f.owner,f.peer) end;if not ok then m.asset=nil;m.mime=nil;m.cipher=nil;m.gone=true end end;if m.post then local v=postview(m.post);m.post=v and v.id or false;m.gone=not v end;items[#items+1]=m end;return enc({items=items,next=#data>48 and last or 0,user=mini(who),canSend=mayDM(me,who)}) end
 if not mayDM(me,who) then return err(403,'friends_only') end
 if op=='share' then local p=getpost(id,me);if not p or not p.flags.shares or not visible(p.owner,who) then return err(403,'share_denied') end end
 if limited('messages',90,3600) then return err(429,'limit') end;local s=seq();local m={id=a.mid,from=me,at=tm};if op=='share' then m.post=id;put('sharedby',id,me,s) else m.cipher=a.cipher end;put('thread',pair,enc(m),s);put('inbox',me,who,s);put('inbox',who,me,s);return enc({ok=true})
end
return err(404,'gone')
