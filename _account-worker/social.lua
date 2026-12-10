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
local function off(v,u) return has('block',v,u) or has('block',u,v) end
local function member(v) return h('u',v,'name')~=false end
local function visible(v,u) return v==u or (not off(v,u) and (not yes(h('u',v,'private')) or has('fans',v,u))) end
local function mutual(v,u) return v~=u and not off(v,u) and has('fans',v,u) and has('fans',u,v) end
local function mayDM(v,u) return mutual(v,u) and yes(h('u',u,'dm')) end
local function mini(v) return {id=v,name=h('u',v,'name') or '',photo=yes(h('u',v,'photo')),private=yes(h('u',v,'private'))} end
local function info(v) local m=mini(v);m.bio=h('u',v,'bio') or '';m.posts=cnt('own',v);m.followers=cnt('fans',v);m.following=cnt('subs',v);m.mine=v==me;m.visible=visible(v,me);m.followed=has('fans',v,me);m.requested=has('req',v,me);m.canDM=mayDM(me,v);if m.mine then m.dm=yes(h('u',v,'dm'));m.requests=cnt('req',v) end;return m end
local function personList(kind,v,num,filter) local data=page(kind,v,num);local rows={};local pos=0;local scanned=0;for i=1,#data,2 do local u=data[i];scanned=i+1;pos=tonumber(data[i+1]);if not off(me,u) and (not filter or filter(u)) then rows[#rows+1]=mini(u) end;if #rows>=num then break end end;return {items=rows,next=(pos>0 and (scanned<#data or #data>=(num*2+1)*2)) and pos or 0} end
local function getpost(p,u) local raw=call('GET',K('post',p));if not raw then return nil end;local r=cjson.decode(raw);if not visible(r.owner,u) then return nil end;return r end
local function postview(p) local r=getpost(p,me);if not r then return nil end;local m={id=p,owner=mini(r.owner),mine=r.owner==me,kind=r.kind,caption=r.caption,flags=r.flags,at=r.at,liked=has('liked',p,me),saved=has('savedby',p,me)};if r.flags.counts then m.counts={likes=cnt('liked',p),saves=cnt('savedby',p),comments=cnt('voices',p),shares=cnt('sharedby',p)} end;return m end
local function posts(kind,v) local data=page(kind,v,8);local rows={};local pos=0;local scanned=0;for i=1,#data,2 do pos=tonumber(data[i+1]);scanned=i+1;local p=postview(data[i]);if p then rows[#rows+1]=p end;if #rows>=8 then break end end;return {items=rows,next=(pos>0 and (scanned<#data or #data>=34)) and pos or 0} end
local function limited(label,max,ttl) local key=K('rate',me..':'..label);local n=call('INCR',key);if n==1 then call('EXPIRE',key,ttl) end;return n>max end
local function chatkey(u,v) if u<v then return u..':'..v else return v..':'..u end end
if op=='base' then return enc({joined=member(me),user=member(me) and info(me) or nil}) end
if op=='join' or op=='sync' then
 if op=='sync' and not member(me) then return err(403,'join_first') end
 local fresh=not member(me);if fresh then call('HSET',K('u',me),'private',bit(a.private~=false),'dm','1');put('members','all',me,seq()) end
 call('HSET',K('u',me),'name',a.name,'bio',a.bio,'photo',bit(a.photo~=''));if a.photo~='' then call('SET',K('pic',me),a.photo) else call('DEL',K('pic',me)) end;return enc({joined=true,user=info(me)})
end
if not member(me) then return err(403,'join_first') end
if op=='prefs' then call('HSET',K('u',me),'private',bit(a.private),'dm',bit(a.dm));return enc({user=info(me)}) end
if op=='profile' or op=='avatar' or op=='followers' or op=='following' or op=='profilePosts' then
 if who=='' then who=me end;if not member(who) or off(me,who) then return err(404,'gone') end
 if op=='profile' then return enc({user=info(who)}) elseif op=='avatar' then return enc({photo=call('GET',K('pic',who)) or ''}) end
 if not visible(who,me) then return err(403,'private') end
 if op=='profilePosts' then return enc(posts('own',who)) end;return enc(personList(op=='followers' and 'fans' or 'subs',who,16))
end
if op=='people' then local q=string.lower(a.q or '');return enc(personList('members','all',20,function(u) return u~=me and (q=='' or string.find(string.lower(h('u',u,'name') or ''),q,1,true)~=nil) end)) end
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
if op=='feed' then return enc(posts('feed','all')) elseif op=='saved' then return enc(posts('bookmarks',me)) end
if op=='prepare' then if limited('uploads',8,86400) then return err(429,'limit') end;local d={owner=me,mime=a.mime,size=a.size};call('SET',K('draft',id),enc(d),'EX',1800);call('ZADD',z..'stale',tm+86400000,id..'|'..a.mime);return enc({ok=true}) end
if op=='draft' or op=='publish' then
 local existing=getpost(id,me);if existing and existing.owner==me then return enc({done=true,id=id}) end
 local raw=call('GET',K('draft',id));if not raw then return err(410,'draft_gone') end;local d=cjson.decode(raw);if d.owner~=me then return err(404,'gone') end;if op=='draft' then return enc(d) end
 local s=seq();local row={owner=me,kind=d.mime,caption=a.caption,flags=a.flags,at=tm};call('SET',K('post',id),enc(row));put('own',me,id,s);put('feed','all',id,s);call('DEL',K('draft',id));return enc({id=id,done=true})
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
  local items={};local data=page('thread',pair,24);local last=0;for i=1,math.min(#data,48),2 do local m=cjson.decode(data[i]);last=tonumber(data[i+1]);if m.post then local v=postview(m.post);m.post=v and v.id or false;m.gone=not v end;items[#items+1]=m end;return enc({items=items,next=#data>48 and last or 0,user=mini(who),canSend=mayDM(me,who)}) end
 if not mayDM(me,who) then return err(403,'friends_only') end
 if op=='share' then local p=getpost(id,me);if not p or not p.flags.shares or not visible(p.owner,who) then return err(403,'share_denied') end end
 if limited('messages',90,3600) then return err(429,'limit') end;local s=seq();local m={id=a.mid,from=me,at=tm};if op=='share' then m.post=id;put('sharedby',id,me,s) else m.cipher=a.cipher end;put('thread',pair,enc(m),s);put('inbox',me,who,s);put('inbox',who,me,s);return enc({ok=true})
end
return err(404,'gone')
