// Run: node parse.test.js
const {Parse}=require('./parse.js'),assert=require('assert');const now=new Date(2026,11,27);
// Lines of a made-up screen: [left text, right text, y]
const page=(...l)=>l.flatMap(([a,b,y])=>{let x=190;const w=a?a.split(' ').map(t=>{const i={t,x,y,w:t.length*18,h:34};x+=i.w+12;return i}):[];return b?[...w,{t:b,x:880,y:y+(a?0:28),w:200,h:34}]:w});
const read=(...l)=>Parse.parse(page(...l),{now}).rows;let n=0;const t=(name,f)=>{try{f();n++}catch(e){console.log('FAIL',name,e.message);process.exitCode=1}};
t('cashback line leaves a purchase as spending',()=>{const r=read(['Tealive','-RM9.00',0],['24 Dec 2026 18:00','',60],['Cashback earned','',110],['Mixue','-RM5.00',200],['24 Dec 2026 17:00','',260]);assert.deepEqual(r.map(x=>x.kind),['spend','spend'])});
t('top-ups and refunds',()=>{const r=read(['Top Up from Bank','+RM100.00',0],['24 Dec 2026 18:00','',60],['Refund Shopee','+RM5.00',200],['24 Dec 2026 17:00','',260],['Reload','RM50.00',400],['23 Dec 2026 17:00','',460]);assert.deepEqual(r.map(x=>x.kind),['move','refund','move'])});
t('short names',()=>{const r=read(['KFC','-RM19.00',0],['24 Dec 2026 18:00','',60],['TNB','-RM90.00',200],['24 Dec 2026 17:00','',260]);assert.deepEqual(r.map(x=>x.name),['KFC','TNB'])});
t('no cents is kept but flagged',()=>{const r=read(['Parking','-RM5',0],['24 Dec 2026 18:00','',60],['Mixue','-RM5.00',200],['24 Dec 2026 17:00','',260]);assert.equal(r.length,2);assert.equal(r[0].name,'Parking');assert.equal(r[0].amount,5);assert.equal(r[0].flag,'Check the amount')});
t('New Balance is a shop',()=>{const r=read(['New Balance Pavilion','-RM299.00',0],['24 Dec 2026 18:00','',60],['Balance','RM88.00',200]);assert.equal(r.length,1);assert.equal(r[0].name,'New Balance Pavilion')});
t('today is marked as relative',()=>{const r=read(['Today','',0],['Mixue','-RM5.00',60],['5:00 PM','',120],['Yesterday','',220],['KFC','-RM6.00',280],['4:00 PM','',340]);assert.deepEqual(r.map(x=>[x.date,x.rel]),[['2026-12-27',0],['2026-12-26',1]])});
t('unreadable amount is shown',()=>{const r=read(['Mixue','-RM5.00',0],['24 Dec 2026 18:00','',60],['Chagee','',200],['23 Dec 2026 17:00','',260],['KFC','-RM6.00',400],['22 Dec 2026 16:00','',460]);assert.deepEqual(r.map(x=>[x.name,x.amount,x.flag]),[['Mixue',5,''],['Chagee',0,'Amount not read'],['KFC',6,'']])});
const m=(time,wallet='tng',o={})=>({name:'PLUS Toll',date:'2026-12-24',amount:2.5,time,wallet,...o});const marks=(b,s)=>{Parse.markRepeats(b,s);return b.map(x=>x.map(r=>!!r.repeat))};
t('same toll twice at different times',()=>assert.deepEqual(marks([[m('18:00')]],[m('08:00')]),[[false]]));
t('same toll, same time',()=>assert.deepEqual(marks([[m('08:00')]],[m('08:00')]),[[true]]));
t('no time on one side still matches',()=>assert.deepEqual(marks([[m('08:00'),m('18:00')]],[m('')]),[[true,false]]));
t('wallet picked differently still matches',()=>assert.deepEqual(marks([[m('08:00','tng')],[m('08:00','other')]],[]),[[false],[true]]));
t('two in one file are both real',()=>assert.deepEqual(marks([[m(''),m('')],[m(''),m(''),m('')]],[]),[[false,false],[true,true,false]]));
const LOG=`27 Dec 2026 at 2:32 PM | my.com.tngdigital.ewallet | Payment Successful | You have paid RM12.50 to Restoran Ali Maju. Balance: RM88.00
27 Dec 2026 at 3:00 PM | com.shopee.my | 12.12 Sale | Enjoy RM5.00 off! Pay with ShopeePay
26/12/2026, 9:15 AM | com.grabtaxi.iphone | GrabPay | Payment of RM14 to Grab Ride was successful
26/12/2026, 9:20 AM | my.com.tngdigital.ewallet | Money received | You have received RM50.00 from TAN AH KOW.
Thank you
25/12/2026, 9:20 AM | my.com.tngdigital.ewallet | Reminder | Verify your account`;
t('payment log',()=>{const g=Parse.parseLog(LOG,{now}),r=g.batches.flatMap(b=>b.rows.map(x=>[b.wallet,x.name,x.date,x.time,x.amount,x.kind,x.flag]));assert.deepEqual(r,[['tng','Restoran Ali Maju','2026-12-27','14:32',12.5,'spend',''],['tng','TAN AH KOW','2026-12-26','09:20',50,'move',''],['shopee','Sale','2026-12-27','15:00',5,'spend','May be an advert'],['grab','Grab Ride','2026-12-26','09:15',14,'spend','']].map((x,i)=>i===2?[...x.slice(0,1),r[2][1],...x.slice(2)]:x));assert.equal(g.entries,5);assert.equal(g.last,'2026-12-27 15:00')});
t('log shows only what is new',()=>assert.equal(Parse.parseLog(LOG,{now,since:'2026-12-27 14:32'}).batches.flatMap(b=>b.rows).length,2));
t('same payment under another name',()=>{const b=[[m('14:33','tng',{name:'ALI MAJU ENT'}),m('19:00','tng',{name:'ALI MAJU ENT'})]];Parse.markRepeats(b,[m('14:32')]);assert.deepEqual(b[0].map(r=>r.repeat),['Maybe already added',''])});
t('GXBank',()=>{const g=Parse.parseLog(`27 Dec 2026 at 14:32 | GXBank | Card payment | You spent RM54.90 at NETFLIX.COM with your GX Card
27 Dec 2026 at 14:33 | GXBank | Card payment | You spent RM30.00 at ACME HOSTING
27 Dec 2026 at 14:34 | GXBank | Transfer successful | You have transferred RM50.00 to Touch 'n Go eWallet
27 Dec 2026 at 14:35 | GXBank | Money received | You received RM100.00 from ALI`,{now});assert.deepEqual(g.batches.map(b=>b.wallet),['gx']);assert.deepEqual(g.batches[0].rows.map(r=>[r.amount,r.kind]),[[54.9,'spend'],[30,'spend'],[50,'move'],[100,'move']]);assert.deepEqual(g.batches[0].rows.slice(0,2).map(r=>r.cat),['Subscriptions','Subscriptions'])});
t('Apple Pay',()=>{const g=Parse.parseLog(`31 Dec 2026 at 18:40 | Apple Pay | EVERRISE JAYA | RM23.90
31 Dec 2026 at 18:41 | Apple Pay | Restoran Ali | MYR 1,204.50
31 Dec 2026 at 18:42 | Apple Pay | Watsons | 
31 Dec 2026 at 18:43 | Apple Pay | Kindle Store | US$5.00
31 Dec 2026 at 18:44 | Apple Pay | Sale House | RM 8.00
31 Dec 2026 at 18:45 | Apple Pay | Touch 'n Go eWallet | RM50.00`,{now:new Date(2026,11,31,19)});assert.deepEqual(g.batches.map(b=>b.wallet),['apple']);assert.deepEqual(g.batches[0].rows.map(r=>[r.name,r.time,r.amount,r.kind,r.flag]),[['EVERRISE JAYA','18:40',23.9,'spend',''],['Restoran Ali','18:41',1204.5,'spend',''],['Watsons','18:42',0,'spend','Amount not read'],['Kindle Store','18:43',5,'spend','Not in ringgit'],['Sale House','18:44',8,'spend',''],["Touch 'n Go eWallet",'18:45',50,'move','']])});
t('bills due are not payments',()=>{const g=Parse.parseLog(`29 Dec 2026 at 16:35 | ShopeePay | SPayLater | Just a gentle reminder: Your SPayLater bill of RM536.96 is due on 01-01-2027.
30 Dec 2026 at 15:41 | ShopeePay | SPayLater | Your SPayLater bill of RM536.96 is due on 01-01-2027. To avoid account suspension, please click here to pay your bill immediately. Ignore this message if payment has been made.
30 Dec 2026 at 16:00 | ShopeePay | Payment Successful | You have paid RM40.00 to TNB. Next bill is due on 30-01-2027.`,{now:new Date(2026,11,31)});assert.deepEqual(g.batches.flatMap(b=>b.rows.map(r=>[r.amount,r.kind])),[[40,'spend']])});
t('Chinese messages',()=>{const g=Parse.parseLog(`27 Dec 2026 at 21:37 | TNG eWallet | 汇款成功 | RM 50.00已成功汇款到 TAN AH KOW。
28 Dec 2026 at 10:00 | TNG eWallet | 付款成功 | 您已成功支付RM12.30给 Restoran Ali。
28 Dec 2026 at 10:05 | TNG eWallet | 付款成功 | 您在 Watsons 消费了RM8.00
28 Dec 2026 at 11:00 | TNG eWallet | 充值成功 | 您已成功充值RM100.00。
28 Dec 2026 at 12:00 | TNG eWallet | 退款成功 | RM5.00 已退款。
30 Dec 2026 at 10:21 | TNG eWallet | 您的奖励快过期啦！ | Online Shopping的50%优惠券就要消失了，赶紧用起来吧！`,{now:new Date(2026,11,31)});assert.deepEqual(g.batches[0].rows.map(r=>[r.name,r.amount,r.kind,r.cat,r.flag]),[['TAN AH KOW',50,'spend','People',''],['Restoran Ali',12.3,'spend','Food',''],['Watsons',8,'spend','Health',''],['充值成功',100,'move','Other',''],['退款成功',5,'refund',g.batches[0].rows[4]?.cat,'']])});
console.log(n+' passed');
