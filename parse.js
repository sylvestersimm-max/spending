// Turns text with positions (from a screenshot or a PDF) into payments.
// Pure: no page, no network. items: [{t, x, y, w, h}] with y growing downwards.
(root=>{
const MON={jan:1,feb:2,mar:3,mac:3,apr:4,may:5,mei:5,jun:6,jul:7,aug:8,ogo:8,ogos:8,sep:9,sept:9,oct:10,okt:10,nov:11,dec:12,dis:12};
const MN='jan(?:uary|uari)?|feb(?:ruary|ruari)?|mar(?:ch)?|mac|apr(?:il)?|may|mei|june?|jun|july?|julai|jul|aug(?:ust)?|ogos?|sept?(?:ember)?|oct(?:ober)?|okt(?:ober)?|nov(?:ember)?|dec(?:ember)?|dis(?:ember)?';
const pad=n=>String(n).padStart(2,'0');
const iso=(y,m,d)=>{const t=new Date(y,m-1,d);return t.getFullYear()===y&&t.getMonth()===m-1&&t.getDate()===d?`${y}-${pad(m)}-${pad(d)}`:null};
const year=y=>y<100?2000+y:y;
// Finds one date in the text. Without a year, takes the latest one not in the future.
function findDate(s,now){
 let m,r;const guess=(mo,d)=>{let y=now.getFullYear();if(new Date(y,mo-1,d)>now)y--;return iso(y,mo,d)};
 const out=(m,d)=>d?{date:d,raw:m[0]}:null;
 if(m=s.match(/\b(20\d\d)[-\/.](\d{1,2})[-\/.](\d{1,2})\b/)){if(r=out(m,iso(+m[1],+m[2],+m[3])))return r}
 if(m=s.match(/\b(\d{1,2})[-\/.](\d{1,2})[-\/.](20\d\d|\d\d)\b/)){if(r=out(m,iso(year(+m[3]),+m[2],+m[1])))return r}
 if(m=s.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?[\\s-]*(${MN})\\.?[\\s,-]*(20\\d\\d|\\d\\d(?![\\d:.]))?(?![a-z])`,'i'))){const mo=MON[m[2].toLowerCase().slice(0,3)];if(r=out(m,m[3]?iso(year(+m[3]),mo,+m[1]):guess(mo,+m[1])))return r}
 if(m=s.match(new RegExp(`\\b(${MN})\\.?\\s+(\\d{1,2})(?![\\d:.])(?:st|nd|rd|th)?,?\\s*(20\\d\\d)?`,'i'))){const mo=MON[m[1].toLowerCase().slice(0,3)];if(r=out(m,m[3]?iso(+m[3],mo,+m[2]):guess(mo,+m[2])))return r}
 const day=n=>iso(now.getFullYear(),now.getMonth()+1,now.getDate())&&(()=>{const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()-n);return iso(d.getFullYear(),d.getMonth()+1,d.getDate())})();
 if(m=s.match(/\b(today|hari ini)\b/i))return{date:day(0),raw:m[0],rel:0};
 if(m=s.match(/\b(yesterday|semalam)\b/i))return{date:day(1),raw:m[0],rel:1};
 return null;
}
function findTime(s){
 const m=s.match(/\b(\d{1,2})[:.](\d{2})(?:[:.]\d{2})?\s*([ap])\.?m\b\.?/i)||s.match(/\b(\d{1,2}):(\d{2})(?::\d{2})?\b/);if(!m)return null;
 let h=+m[1];if(h>23||+m[2]>59)return null;if(m[3]){h%=12;if(/p/i.test(m[3]))h+=12}
 return{time:`${pad(h)}:${m[2]}`,raw:m[0]};
}
const AMT=/([-+−–—])?\s*(RM|MYR)?\s*([-+−–—])?\s*(\d{1,3}(?:,\d{3})+|\d+)[.](\d{2})(?![\d:.%])/gi;
function amounts(s){const a=[...s.matchAll(AMT)].map(m=>({v:+(m[4].replace(/,/g,'')+'.'+m[5]),rm:!!m[2],sign:(m[1]||m[3]||'').replace(/[−–—]/,'-'),i:m.index,raw:m[0]})).filter(a=>a.v>0&&a.v<1e6);
 // "RM5" may be five ringgit, or RM0.05 with the dot unread. Keep it, marked as unsure.
 if(!a.length){const m=s.match(/([-+−–—])?\s*(RM|MYR)\s*([-+−–—])?\s*(\d{1,3}(?:,\d{3})+|\d{1,6})\s*$/i);if(m&&+m[4].replace(/,/g,''))a.push({v:+m[4].replace(/,/g,''),rm:true,sign:(m[1]||m[3]||'').replace(/[−–—]/,'-'),i:m.index,raw:m[0],unsure:true})}
 return a}
const STATUS=/\b(success(?:ful)?|completed?|berjaya|selesai|paid|pending|processing)\b/gi;
const FAIL=/\b(failed|unsuccessful|cancel+ed|declined|rejected|expired|reversed|gagal|dibatalkan)\b/i;
const NOTROW=/\b(balance|baki|total|jumlah|subtotal|limit|spent this|you'?ve spent|available|opening|closing)\b/i;
const REFUND=/\brefund|bayaran balik\b/i;
const MOVE=/\b(top[\s-]?up|re-?load(?!\s+payment)|cash[\s-]?in|cash[\s-]?out|tambah nilai|withdraw\w*|pengeluaran|daily earnings|receiv\w*|terima\w*|cash\s?back|reward|transfer to bank|bank transfer|transfer from|to go\+|from go\+|go\+ cash|money\+)/i;
// The payment's own name decides first. Nearby lines count only when there is no minus sign,
// and lines about cashback earned never do.
function kindOf(text,sign,name=''){
 if(sign==='-')return MOVE.test(name)?'move':'spend';
 if(REFUND.test(name)||REFUND.test(text))return'refund';
 if(sign==='+')return'move';
 return MOVE.test(name)||MOVE.test(text.replace(/\b(cash\s?back|rewards?|points?)\b[^\n]{0,20}/gi,' '))?'move':'spend';
}
const CATS=[
 ['Subscriptions',/\b(netflix|spotify|you ?tube|disney\+?|icloud|apple\.com(\/bill)?|apple (music|tv|one)|google (one|storage|workspace)|chat ?gpt|openai|claude(\.ai)?|anthropic|canva|notion|adobe|microsoft 365|dropbox|github|audible|prime video|amazon prime|viu|iqiyi|astro|patreon|linkedin|subscription|langganan)(?![a-z])/i],
 ['Transport',/\b(toll?|plus\b|rfid|parking|parkir|petron|petronas|shell|bhpetrol|caltex|setel|rapid ?kl|mrt|lrt|ktm|bus\b|taxi|grab ?(car|ride|bike)|ride|airasia ride|indrive|maxim|flexi ?parking|smart tunnel|ldp|duke|lekas|sprint|kesas|akleh|besraya|npe|elite|paydirect|smartparking|jomparkir|sg besi|air ?asia|malaysia airlines|batik)\b/i],
 ['Groceries',/\b(lotus'?s?|tesco|aeon|giant|mydin|jaya grocer|village grocer|99 ?speed\s?mart|econsave|nsk|hero market|ben'?s|mercato|7-?\s?eleven|7-?11|kk (super)?mart|family ?mart|cu\b|mynews|mart|grocer\w*|pasar\w*|supermarket|kedai runcit|speedmart)\b/i],
 ['Food',/\b(grab ?food|shopee ?food|food ?panda|mcd\w*|mcdonald'?s?|kfc|starbucks|zus|coffee|kopi|kopitiam|cafe|kafe|restoran|restaurant|nasi|mee|ayam|mamak|bakery|tealive|chagee|mixue|gong cha|pizza|domino'?s|burger|sushi|secret recipe|oldtown|bistro|kitchen|makan|warung|food|tea|boba|noodle\w*|roti|bbq|steamboat|dim sum|bak kut teh|gigi)\b/i],
 ['Bills',/\b(tnb|tenaga|air selangor|syabas|unifi|tm\b|maxis|celcom\w*|digi|u ?mobile|hotlink|yes 5g|time dotcom|indah water|iwk|bill|bil|postpaid|prepaid|insurance|takaful|ptptn|lhdn|cukai|jpj|summons|google)\b/i],
 ['Health',/\b(watsons?|guardian|caring|pharmacy|farmasi|klinik|clinic|hospital|dental|pergigian|big pharmacy|alpro|gym|fitness|anytime)\b/i],
 ['Shopping',/\b(shopee|lazada|tiktok shop|zalora|uniqlo|h&m|ikea|mr\.? ?d\.?i\.?y\.?|miniso|decathlon|popular|padini|harvey norman|senheng|daiso|eco[- ]?shop|nitori|muji|sephora|zara|cotton on)\b/i],
 ['Fun',/\b(gsc|tgv|cinema|wayang|steam|playstation|nintendo|karaoke|bowling|ticket\w*|klook|traveloka|agoda|booking\.com|airbnb|hotel)\b/i],
 ['People',/\b(transfer(red)?( to)?|duitnow transfer|send money|sent to|pindahan|fund transfer|angpow|money packet)\b/i]];
function categoryOf(text,name){
 for(const src of [name||'',text||''])for(const [c,re] of CATS)if(re.test(src))return c;
 return'Other';
}
const WALLETS=[['gx',/\b(gx ?bank|gxbank\w*|gx ?card)\b/i],['shopee',/\b(shopee ?pay|spaylater|shopee)\b/i],['grab',/\b(grab ?pay|grab ?food|grab ?car|grabunlimited|ovo|grab)\b/i],['tng',/\b(touch ?['’‘]?n'? ?go|tng|go\+|tngd\w*|paydirect|duitnow qr tngd)\b/i],['boost',/\bboost\b/i],['setel',/\bsetel\b/i],['bigpay',/\bbig ?pay\b/i]];
function walletOf(text){let best=null,n=0;for(const [id,re] of WALLETS){const c=(text.match(new RegExp(re.source,'gi'))||[]).length;if(c>n){n=c;best=id}}return best}

function toLines(items){
 const a=items.filter(i=>i.t&&i.t.trim()).map(i=>({...i,c:i.y+i.h/2})).sort((p,q)=>p.c-q.c),L=[];
 for(const i of a){
  let l=null;for(let k=L.length-1;k>=0&&k>L.length-6;k--)if(Math.abs(L[k].c-i.c)<.5*Math.min(L[k].h,i.h)+.12*Math.max(L[k].h,i.h)){l=L[k];break}
  if(l){l.items.push(i);l.c=(l.c*(l.items.length-1)+i.c)/l.items.length;l.h=Math.max(l.h,i.h)}else L.push({c:i.c,h:i.h,items:[i]});
 }
 L.sort((p,q)=>p.c-q.c);
 for(const l of L){l.items.sort((p,q)=>p.x-q.x);l.text=l.items.map(i=>i.t.trim()).join(' ')}
 return L;
}
// Words read out of an icon sit apart, to the left of the real text.
function dropIcon(items){
 let a=items.slice();
 while(a.length>1&&!/^[-+−–—]?\s*(RM|MYR|\d+[.,])/i.test(a[1].t.trim())&&a[0].t.trim().length<=3&&(a[1].x-(a[0].x+a[0].w)>.75*a[1].h||a[0].h>1.7*a[1].h))a.shift();
 return a;
}
function tidy(s){
 return s.replace(STATUS,' ').replace(/\b(mon|tue|tues|wed|thu|thurs|fri|sat|sun)(day|nesday|rsday|urday|sday)?\b,?/gi,m=>/^(sun|sat|mon|wed)$/i.test(m)&&s.length>12?m:' ')
  .replace(/^(payment to|paid to|pay to|payment[:\s-]+(?=\S)|bayaran kepada)\s*/i,'').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N})+!.]+$/gu,'').replace(/\s{2,}/g,' ').trim();
}
const TITLE=/\b(history|transactions|sejarah|transaksi|activity|aktiviti)$/i;
const real=s=>(s.match(/\p{L}/gu)||[]).length>=2;
const HEAD=[['date',/^(date|tarikh)$/i],['status',/^status$/i],['type',/^(transaction|type|jenis)$/i],['ref',/^ref/i],['desc',/^(desc|keterangan|merchant)/i],['det',/^(details?|butiran|remarks?)$/i],['amt',/^(amount|amaun|jumlah)/i],['bal',/^(wallet|balance|baki)$/i]];
// A PDF often hands over several cells as one run. Split into words, placed by their share of the width.
const split=items=>items.flatMap(i=>{const n=i.t.length;return[...i.t.matchAll(/\S+/g)].map(m=>({...i,t:m[0],x:i.x+i.w*m.index/n,w:i.w*m[0].length/n}))});
function headerOf(l){
 const c=[];for(const i of l.items){const k=HEAD.find(([,re])=>re.test(i.t));if(k&&!c.some(o=>o.k===k[0]))c.push({k:k[0],x:i.x})}
 return c.length>=3&&c.some(o=>o.k==='date')&&c.some(o=>o.k==='amt')?c:null;
}
function parse(items,opt={}){
 const now=opt.now||new Date(),L=toLines(opt.pdf?split(items):items),whole=L.map(l=>l.text).join('\n'),wallet=walletOf((opt.file||'')+'\n'+whole);
 const strict=/\b(RM|MYR)\s*[-+]?\s*\d/i.test(whole);
 let cols=null,hy=null;const A=[];
 L.forEach((l,n)=>{
  const h=headerOf(l);if(h){cols=h;hy=l;l.skip=true;return}
  if(hy&&l.c-hy.c<3*hy.h&&l.items.every(i=>/^(type|no\.?|id|\(?rm\)?|\(?myr\)?|balance|wallet|amount|time)$/i.test(i.t))){l.skip=true;return}
  l.table=cols;
  let a=amounts(l.text).filter(a=>cols||a.rm||a.sign||!strict);
  if(!a.length)return;
  if(cols){if(!findDate(l.text,now)&&!A.length)return;l.amt=a[0];l.bal=a[1]?.v}
  else{if(NOTROW.test(l.text.replace(/new balance/gi,''))){l.skip=true;return}l.amt=opt.pdf?a[0]:a[a.length-1];if(opt.pdf)l.bal=a[1]?.v}
  l.sus=l.amt.unsure||l.items.some(i=>i.sus);
  A.push(l);
 });
 // One receipt rather than a list: read its labels.
 const distinct=[...new Set(A.map(l=>l.amt.v))];
 if(!cols&&distinct.length===1&&A.length<=2){
  const re=/^\W*(merchant(?: name)?|paid to|pay to|payment to|recipient(?: name)?|transfer to|receiver|penerima|to|store)\b[:\s]*/i;
  const k=L.findIndex(l=>re.test(l.text)&&!amounts(l.text).length);
  if(k>=0){
   let name=tidy(L[k].text.replace(re,''));if(!real(name)&&L[k+1])name=tidy(L[k+1].text);
   const d=L.map(l=>findDate(l.text,now)).find(Boolean),t=L.map(l=>findTime(l.text)).find(Boolean);
   if(real(name))return{wallet,rows:[row(name,d?.date,t?.time,A[0].amt.v,kindOf(whole.replace(/^.*(balance|cashback|reward).*$/gim,''),A[0].amt.sign==='+'?'+':''),whole,now)].map(r=>A.some(l=>l.sus)?{...r,flag:'Check the amount'}:r)};
  }
 }
 // Every other line belongs to the amount it sits closest to.
 A.forEach(l=>l.own=[]);
 // In a table whose cells start level, everything under a row is that row's.
 const first=hy&&L.slice(L.indexOf(hy)+1).find(l=>!l.skip),level=!!first&&first===A[0];
 // Do dates head a group of payments, or sit under each one? Go by what most of them do.
 let under=0,over=0;for(const l of L)if(!l.skip&&!l.amt&&findDate(l.text,now)){const u=Math.min(...A.filter(a=>a.c<l.c).map(a=>l.c-a.c)),d=Math.min(...A.filter(a=>a.c>l.c).map(a=>a.c-l.c));if(findTime(l.text)||u<d)under++;else over++}
 const heads=l=>!findTime(l.text)&&!(under>2*over);
 let heading=null,headRel;const ai=new Map(A.map((l,i)=>[l,i]));let prev=-1;
 for(const l of L){
  if(ai.has(l)){prev=ai.get(l);l.head=heading;l.headRel=headRel;continue}
  if(l.skip)continue;
  const up=prev>=0?l.c-A[prev].c:Infinity,dn=A[prev+1]?A[prev+1].c-l.c:Infinity,d=findDate(l.text,now);
  const rest=d&&tidy(l.text.replace(d.raw,' ').replace(findTime(l.text)?.raw||'\u0000',' '));
  if(d&&!l.table&&dn<=up&&heads(l)){heading=d.date;headRel=d.rel;if(!real(rest||''))continue}
  if(d&&!l.table&&up<dn&&up>4.5*l.h&&heads(l)){heading=d.date;headRel=d.rel;continue}
  if(l.table&&level&&prev>=0){if(up<12*l.h)A[prev].own.push(l);continue}
  const lim=(l.table?9:d?14:7)*Math.max(l.h,8);
  if(up<=dn&&up<lim)A[prev].own.push(l);else if(dn<up&&dn<lim)A[prev+1].own.unshift(l),A[prev+1].own.sort((p,q)=>p.c-q.c);
 }
 // A second "date and time" line under one amount means the next amount could not be read.
 // Show that payment with the amount missing, never drop it quietly.
 if(!cols&&!opt.pdf){
  const own=A.flatMap(l=>l.own),clock=own.some(x=>findTime(x.text)),stamp=x=>clock?!!findTime(x.text):!!findDate(x.text,now);
  for(const l of A.slice()){
   const st=l.own.filter(stamp).sort((p,q)=>Math.abs(p.c-l.c)-Math.abs(q.c-l.c));if(stamp(l))st.unshift(l);
   for(const x of st.slice(1)){
    const above=A.flatMap(a=>a.own).filter(y=>y!==x&&y.c<x.c&&x.c-y.c<2.6*x.h&&!stamp(y)&&!amounts(y.text).length);
    for(const a of A)a.own=a.own.filter(y=>y!==x&&!above.includes(y));
    A.push({...x,lost:true,own:above,head:l.head,headRel:l.headRel,amt:{v:0,sign:''}});
   }
  }
  A.sort((p,q)=>p.c-q.c);
 }
 const rows=A.map(l=>{
  const all=[l,...l.own].sort((p,q)=>p.c-q.c),txt=all.map(x=>x.text).join(' ');
  let d=findDate(l.text,now)||l.own.map(x=>findDate(x.text,now)).find(Boolean),t=findTime(l.text)||l.own.map(x=>findTime(x.text)).find(Boolean),name='',type='';
  if(l.table){
   const cell=k=>{const c=l.table.findIndex(o=>o.k===k);if(c<0)return'';const s=l.table.slice().sort((p,q)=>p.x-q.x),j=s.findIndex(o=>o.k===k),lo=s[j].x-7,hi=s[j+1]?s[j+1].x-7:1e9;return all.flatMap(x=>x.items.filter(i=>i.x>=lo&&i.x<hi).map(i=>i.t.trim())).join(' ').replace(/\s+/g,' ').trim()};
   type=cell('type');name=[cell('desc'),cell('det')].map(tidy).find(s=>real(s)&&!/^(payment|duitnow( qr)?|n\/?a)$/i.test(s))||tidy(type);
  }else{
   const strip=x=>{const its=dropIcon(x.items);let s=its.map(i=>i.t.trim()).join(' ');if(x===l){const a=!l.lost&&amounts(s).pop();if(a)s=s.slice(0,a.i)}const dd=findDate(s,now),tt=findTime(s);if(dd)s=s.replace(dd.raw,' ');if(tt)s=s.replace(tt.raw,' ');return tidy(s)};
   name=strip(l);
   if(!real(name)){
    // The words just above the amount name the payment; failing that, the words just below.
    const o=all.filter(x=>x!==l&&!TITLE.test(x.text)&&real(strip(x))),up=o.filter(x=>x.c<l.c).reverse(),pick=up[0]||o[0];
    name=pick?strip(pick):'';if(up[1]&&up[0].c-up[1].c<1.5*up[0].h&&!findDate(up[1].text,now)&&!findTime(up[1].text))name=strip(up[1])+' '+name;
   }
  }
  const failed=FAIL.test(txt)&&!FAIL.test(name);
  const r=row(name,d?.date||l.head,t?.time,l.amt.v,kindOf(l.table?`${type} ${name}`:txt,l.amt.sign,l.table?`${type} ${name}`:name),`${type} ${txt}`,now);
  r.bal=l.bal;const rel=d?d.rel:l.headRel;if(rel!==undefined)r.rel=rel;if(l.lost)r.flag='Amount not read';else if(l.sus)r.flag='Check the amount';else if(failed)r.flag='Did not go through';
  else if(!l.table&&!name&&findDate(l.text,now))r.flag='Looks like a daily total';
  return r;
 });
 // A running balance settles whether money went out or came in.
 const step=(i,j)=>rows[j]&&rows[i].bal!=null&&rows[j].bal!=null?Math.round((rows[i].bal-rows[j].bal)*100):null;
 const fits=o=>rows.filter((r,i)=>{const s=step(i,i+o);return s!==null&&Math.abs(s)===Math.round(r.amount*100)}).length;
 const f1=fits(1),f0=fits(-1),o=f1>f0?1:-1;
 if(Math.max(f1,f0)>=2)rows.forEach((r,i)=>{const s=step(i,i+o);if(s===Math.round(r.amount*100)&&r.kind==='spend')r.kind='move'});
 rows.forEach(r=>delete r.bal);
 return{wallet,rows};
}
function row(name,date,time,amount,kind,text,now){
 const r={name:name||'Unnamed payment',date:date||null,time:time||'',amount,kind,cat:kind==='move'?'Other':categoryOf(text,name),flag:''};
 if(!date)r.flag='Add the date';else if(new Date(date+'T00:00')>now)r.flag='Check the date';else if(!name)r.flag='Add a name';
 return r;
}
const keyOf=r=>[r.date,Math.round(r.amount*100),r.name.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'').slice(0,6)].join('|');
// batches: one list of rows per file. A row repeats an earlier one (saved, or from another file) when
// day, amount and name agree and the times do not differ. Each earlier row can be matched once per file,
// so two equal payments inside one file both count. The wallet is left out: it may be picked later.
function markRepeats(batches,saved){
 const pool=saved.map(r=>({r,why:'Already added'}));
 for(const b of batches){
  const free=new Set(pool),fresh=[],left=[];
  const match=(r,ok)=>{for(const p of free)if(keyOf(p.r)===keyOf(r)&&ok(p.r)){free.delete(p);r.repeat=p.why;return true}return false};
  for(const r of b){r.repeat='';if(!match(r,q=>q.time===r.time))left.push(r)}
  // The same payment can carry another name in a notification than in a statement. If day and
  // amount agree and the times do not rule it out, leave it unticked and let the owner decide.
  const mins=t=>+t.slice(0,2)*60+ +t.slice(3),near=(q,r)=>!q.time||!r.time||Math.abs(mins(q.time)-mins(r.time))<=3;
  const later=[];for(const r of left)if(!match(r,q=>!q.time||!r.time))later.push(r);
  for(const r of later){
   let hit=null;for(const p of free)if(p.r.date===r.date&&r.amount&&Math.round(p.r.amount*100)===Math.round(r.amount*100)&&(p.r.kind==='move')===(r.kind==='move')&&near(p.r,r)){hit=p;break}
   if(hit){free.delete(hit);r.repeat='Maybe already added'}else fresh.push({r,why:'Same as another picture'});
  }
  pool.push(...fresh);
 }
}
// A log written by an iPhone Shortcut, one notification per entry: date | app | title | message
// A bill that is due has not been paid yet, so it is no payment at all.
const DUE=/\b(?:(?:is|are|falls?|was) (?:over)?due|(?:over)?due (?:on|by|date|in|soon|today|tomorrow)|payment reminder|jatuh tempo)\b|到期|待还|请.{0,6}(?:还款|缴)/i,SETTLED=/\b(?:success\w*|berjaya|has been (?:paid|deducted|received)|(?:we(?:'|’)?ve|have) received|thank you for (?:your )?pay\w*)\b|成功|已(?:付|支付|还|扣)/i;
// Chinese has no spaces, so \b never matches there and it needs its own rules.
const ZH={paid:/付款|支付|消费|扣款|汇款|转账|收到|收款|退款|充值|提现|缴费|还款/,move:/充值|提现|收到|收款|返现|奖励/,refund:/退款/,advert:/优惠|券|折扣|打折|免费|抽奖|赢取|领取/,send:/汇款|转账/,
 name:/(?:汇款|转账|付款|支付)\s*(?:到|至|给)\s*([^。，！,!|]+)|(?:在|向|于)\s*([^。，！,!|]+?)\s*(?:成功)?(?:付款|支付|消费|转账|汇款|扣款)/};
const PAID=/\b(paid|pay(ment|ing)?|spent|deducted|charged|purchase|transfer\w*|sent|receiv\w*|re-?load\w*|top[\s-]?up|refund\w*|dibayar|bayaran|pembayaran|ditolak|pindahan|diterima|tambah nilai)\b/i;
const ADVERT=/\b(up to|voucher|promo\w*|% ?off|rm ?\d+ off|win|enjoy|claim|deal|sale|hurry|free|jom|tebus|menangi|diskaun|discount)\b/i;
function parseLog(text,opt={}){
 const now=opt.now||new Date(),E=[],by={};
 for(const line of text.replace(/\r/g,'').split('\n')){
  const p=line.split('|').map(x=>x.trim()),d=p.length>=3&&findDate(p[0],now);
  if(d)E.push({date:d.date,time:findTime(p[0])?.time||'',app:p[1],title:p[2],body:p.slice(3).join(' ')});
  else if(E.length&&line.trim())E[E.length-1].body+=' '+line.trim();
 }
 let last='';
 for(const e of E){
  const stamp=e.date+' '+e.time;if(stamp>last)last=stamp;if(opt.since&&stamp<opt.since)continue;
  // An Apple Pay tap: the title is the shop and the body is the amount, so nothing needs guessing.
  if(/^apple pay$/i.test(e.app)){
   const m=e.body.match(/(\d{1,3}(?:,\d{3})+|\d+)(\.\d{1,2})?/),v=m?+(m[1].replace(/,/g,'')+(m[2]||'')):0,cur=e.body.replace(/[\d.,\s\u00a0-]/g,'');
   const own=/^(touch ?['’‘]?n'? ?go|tng|shopee ?pay|grab ?pay|boost|setel|big ?pay)\b/i.test(e.title);
   const r=row(tidy(e.title),e.date,e.time,v,own?'move':'spend',e.title,now);
   r.flag=!v?'Amount not read':cur&&!/^(RM|MYR)$/i.test(cur)?'Not in ringgit':r.flag;(by.apple??=[]).push(r);continue;
  }
  const txt=`${e.title}. ${e.body}`,plain=txt.replace(/\b(balance|baki)\b[^\d]{0,20}(RM)?\s*[\d,]+(\.\d\d)?/gi,' ');
  let a=amounts(plain).find(x=>x.rm||x.sign);
  if(!a){const m=plain.match(/\bRM\s?(\d{1,3}(?:,\d{3})+|\d{1,6})(?![\d.,]*\d)/i);if(m)a={v:+m[1].replace(/,/g,''),sign:''}}
  if(DUE.test(plain)&&!SETTLED.test(plain))continue;
  const paid=PAID.test(plain)||ZH.paid.test(plain),ad=ADVERT.test(plain)||ZH.advert.test(plain)||!paid;if(!a&&!(paid&&!ADVERT.test(plain)))continue;if(!a&&!/\b(success|berjaya|paid)|成功/i.test(plain))continue;
  const m=plain.replace(/(RM|MYR)\s?[\d,]+(\.\d\d)?/gi,' ').match(/\b(?:to|at|from|kepada|daripada|di)\s+(?!your\b|you\b)(.+?)(?=\s+(?:is|was|were|on|has|have|via|using|with|successful\w*|telah|berjaya|pada|dengan)\b|\s+at\s+\d|[.,!;:](?:\s|$)|$)/i);
  const z=plain.replace(/(RM|MYR)\s?[\d,]+(\.\d\d)?/gi,' ').match(ZH.name),name=tidy((z&&(z[1]||z[2]))||(m?m[1]:''))||tidy(e.title),kind=ZH.refund.test(plain)?'refund':ZH.move.test(plain)?'move':kindOf(txt,'',''),w=walletOf(e.app+' '+e.app+' '+e.app+' '+e.title)||walletOf(e.body)||'other';
  const own=w==='gx'&&kind==='spend'&&/^(touch ?['’‘]?n'? ?go|tng|shopee ?pay|grab ?pay|boost|setel|big ?pay)\b/i.test(name);
  const r=row(real(name)?name:'',e.date,e.time,a?a.v:0,own?'move':kind,txt,now);
  if(r.kind==='spend'&&r.cat==='Other'&&ZH.send.test(plain))r.cat='People';
  if(w==='gx'&&r.kind==='spend'&&r.cat==='Other')r.cat='Subscriptions';r.flag=!a?'Amount not read':ad?'May be an advert':r.flag;
  (by[w]??=[]).push(r);
 }
 return{entries:E.length,last,batches:Object.entries(by).map(([wallet,rows])=>({wallet,rows}))};
}
root.Parse={parse,parseLog,findDate,findTime,amounts,categoryOf,markRepeats,walletOf,tidy};
})(typeof module!=='undefined'?module.exports:self);
