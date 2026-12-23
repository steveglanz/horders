// Batch 18 step 4: each place's opening room and first fight room in 3D, bare canvas at 390x844.
// npm run build && node tools/openrooms18s4.cjs <outDir> <seed,seed> <place> [place...]   (KINDS=start,fight DSF=2 HUD=1)
const { chromium } = require('playwright'); const http=require('http'),fs=require('fs'),path=require('path');
const dist=path.resolve('dist'), out=process.argv[2]; fs.mkdirSync(out,{recursive:true});
const seeds=process.argv[3].split(',').map(Number);
const srv=http.createServer((q,r)=>{const p=new URL(q.url,'http://x').pathname;const f=path.join(dist,p==='/hd2d.js'?'hd2d.js':'index.html');r.writeHead(200,{'content-type':f.endsWith('.js')?'text/javascript':'text/html'});r.end(fs.readFileSync(f));}).listen(0);
const DSF=+(process.env.DSF||1);
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:DSF,isMobile:true,hasTouch:true});
 await ctx.route('https://*.supabase.co/**',r=>r.abort());
 await ctx.addInitScript(h=>{localStorage.setItem('horders.display.v1',JSON.stringify({graphics:'full'}));localStorage.setItem('horders.hero.v1',h)},fs.readFileSync('tools/heroes/hero-t8.json','utf8'));
 const page=await ctx.newPage();page.on('pageerror',e=>console.log('ERR',e.message));
 await page.goto(`http://127.0.0.1:${srv.address().port}/?seed=3&god=1&hd2d=1`);
 await page.waitForFunction(()=>!!window.__ember&&!document.getElementById('startBtn').disabled,null,{timeout:60000});
 await page.evaluate(()=>document.getElementById('startBtn').click());
 await page.waitForFunction(()=>window.__ember.scene()?.world,null,{timeout:120000});
 let styled=false;
 for(const d of process.argv.slice(4))for(const seed of seeds)for(const kind of (process.env.KINDS||'start,fight').split(',')){const t0=Date.now();try{
  await page.evaluate(([d,seed])=>{const s=window.__ember.scene();window.__old=s.world;s.warp=1;s.scene.restart({opts:{cls:'emberwright',dungeon:d,tier:8,invulnerable:true,seed,halls:true},hud:s.hud,onEnd:()=>{}});},[d,seed]);
  await page.waitForFunction(()=>{const s=window.__ember.scene(),w=s?.world;if(!w||w===window.__old)return false;while(w.state==='draft'&&w.choicesOf(0).length)w.choose(0);return w.state==='running'&&w.tick>2&&s.hd2d;},null,{timeout:120000,polling:100});
  await page.evaluate(([kind])=>{const s=window.__ember.scene(),w=s.world;s.warp=0;s.autopilot=false;
   if(kind==='fight'){const pk=w.halls.packs.find(q=>w.halls.rooms[q.room].id==='R3')||w.halls.packs[0];const p=w.heroData(0).player;const rm=w.halls.rooms[pk.room];p.x=p.px=pk.x;p.y=p.py=pk.y+110;
    for(let k=0;k<40;k++){while(w.state==='draft'&&w.choicesOf(0).length)w.choose(0);w.step(w.heroes.map(()=>({x:0,y:0})))}}
   s.warp=1;},[kind]);
  await page.waitForTimeout(1500);await page.evaluate(()=>{window.__ember.scene().warp=0});
  if(!styled&&!process.env.HUD){await page.addStyleTag({content:'*{visibility:hidden !important} canvas{visibility:visible !important}'});styled=true}
  await page.waitForTimeout(500);
  await page.screenshot({path:`${out}/${d}-${seed}-${kind}.png`});
  console.log(d,seed,kind,((Date.now()-t0)/1000)|0);}catch(e){console.log('FAIL',d,kind,e.message.slice(0,200))}}
 await b.close();srv.close();})();
