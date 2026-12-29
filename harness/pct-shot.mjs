import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
 import { readFile, mkdir } from 'node:fs/promises'; import { createServer } from 'node:http'; import { join, extname } from 'node:path';
// Знімки поля «Відсоток водія» (З-139) на вигаданих даних: node harness/pct-shot.mjs <тека>
const root=new URL('..',import.meta.url).pathname,out=process.argv[2]||root+'harness/out/pct';await mkdir(out,{recursive:true});
const FX=JSON.parse(await readFile(root+'/harness/fixtures.json','utf8')),R=FX.roles['керівник'];
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'};
const s=createServer(async(q,r)=>{const p=decodeURIComponent(q.url.split('?')[0]);try{const b=await readFile(join(root,p==='/'?'index.html':p.slice(1)));r.writeHead(200,{'content-type':T[extname(p)]||'text/html'});r.end(b);}catch{r.writeHead(404);r.end();}});await new Promise(z=>s.listen(0,'127.0.0.1',z));
const b=await chromium.launch();let bad=0;
for(const [w,h,theme] of [[1280,600,'light'],[1440,790,'light'],[1536,730,'dark'],[390,844,'light'],[390,844,'dark']]){
 const sent=[];const C=JSON.parse(JSON.stringify(R['driver.card']));
 const ans=d=>{if(d.action==='login.code'||d.action==='me')return Object.assign({token:'mock'},R.me);if(d.action==='batch')return{ok:true,results:(d.calls||[]).map(ans)};if(d.action==='driver.card')return C;
  if(d.action==='drv.pct'){sent.push(d);if(d.pct===17)return{ok:true,saved:true,pct:Object.assign({},C.pct)};if(d.from<C.pct.min)return{ok:false,error:'Раніше 28.12.2026 не можна: ті рейси вже пораховані',code:'invalid'};return{ok:true,saved:true,pct:{now:17,next:{pct:d.pct,from:d.from},min:C.pct.min,edit:true,list:[{pct:d.pct,from:d.from},{pct:17,from:'2026-01-01'}]}};}
  if(d.action==='unit')return R['unit:'+(d.kind||d.k||d.type||'driver')]||R['unit:driver'];return R[d.action==='list'?'list:'+d.sheet:d.action]||(d.action==='list'?{ok:true,rows:[]}:{ok:true});};
 const c=await b.newContext({viewport:{width:w,height:h},serviceWorkers:'block',deviceScaleFactor:2,locale:'uk-UA'});
 await c.addInitScript(t=>{localStorage.setItem('theme',t);localStorage.setItem('navhint_v47','1');['tour1_','tour2_'].forEach(p=>localStorage.setItem(p+'керівник','1'));const o=Storage.prototype.getItem;Storage.prototype.getItem=function(k){return /^news/i.test(k)?'1':o.call(this,k);};},theme);
 await c.route(/script\.google\.com/,r=>{let d={};try{d=JSON.parse(r.request().postData()||'{}');}catch(e){}r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(ans(d))});});
 const p=await c.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>{bad++;console.log('JS',e.message);});
 await p.goto('http://127.0.0.1:'+s.address().port+'/');await p.fill('#code','1234567890');await p.press('#code','Enter');await p.waitForFunction(()=>!!document.body.dataset.role);await p.waitForTimeout(600);
 await p.evaluate(()=>{const x=document.createElement('button');x.dataset.hsgo='driver';x.dataset.hsid='D06';document.querySelector('main').appendChild(x);x.click();x.remove();});
 await p.waitForSelector('[data-dc="pct"]');await p.waitForTimeout(300);const sh=n=>p.screenshot({path:`${out}/${w}-${theme}-${n}.png`});
 await sh('1');await p.click('[data-dc="pct"]');await p.waitForTimeout(250);await sh('2');
 await p.fill('#dpV','багато');await p.click('.dc-pct [data-a="1"]');const m1=await p.textContent('#dpM');
 await p.fill('#dpV','18');await p.fill('#dpD','2026-12-01');await p.click('.dc-pct [data-a="1"]');await p.waitForTimeout(250);const m2=await p.textContent('#dpM');await sh('3');
 await p.fill('#dpD','2027-01-10');await p.click('.dc-pct [data-a="1"]');await p.waitForSelector('.dc-pct',{state:'detached'});await p.waitForTimeout(250);await sh('4');
 await p.click('[data-dc="pct"]');await p.waitForTimeout(250);await sh('5');
 const o=await p.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,document.querySelector('.dc-pct').scrollHeight>innerHeight]);
 await p.click('.dc-pct [data-a="2"]');await p.waitForSelector('.dc-pct',{state:'detached'});const m3=await p.textContent('[data-dc="pct"]');
 console.log(w,theme,m3,m1,'|',m2,'|',JSON.stringify(sent.map(x=>[x.id,x.pct,x.from])),o);await c.close();}
await b.close();s.close();console.log('bad',bad);
