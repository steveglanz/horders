const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2});
for(const f of ['1-seal','2-behind','3-settings']){await p.goto('file:///tmp/fp/'+f+'.html');await p.screenshot({path:'/tmp/fp/'+f+'.png'});}await b.close();})();
