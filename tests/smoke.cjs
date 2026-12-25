const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const types = {'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html',
  '.css':'text/css','.webmanifest':'application/manifest+json','.glb':'model/gltf-binary',
  '.woff2':'font/woff2','.jpg':'image/jpeg','.png':'image/png'};
const prefix='/kinderspiele/';
const root=path.resolve(__dirname,'../dist');
const server = http.createServer(async(req,res)=>{
  const url = new URL(req.url,'http://localhost');
  const file=path.resolve(root,url.pathname.slice(prefix.length)+(url.pathname.endsWith('/')?'index.html':''));
  try {
    if (!url.pathname.startsWith(prefix) || !file.startsWith(root+path.sep)) throw Error();
    const data=await fs.readFile(file);
    res.writeHead(200,{'Content-Type':types[path.extname(file)] || 'text/plain'}).end(data);
  } catch { res.writeHead(404).end(); }
});

async function test(){
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+server.address().port+prefix;
  const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']});
  try {
    const page=await browser.newPage({viewport:{width:1024,height:768}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.stack));
    page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
    page.on('console',m=>{if(m.type()==='error'||m.text().includes('Modell nicht geladen'))errors.push(m.text())});
    page.on('requestfailed',r=>{if(!r.failure().errorText.includes('ABORTED'))errors.push(r.url())});
    async function checkHome(){
      const result=await page.evaluate(()=>{
        const home=document.querySelector('#home-link');
        const rect=home.getBoundingClientRect();
        const blocked=[...document.querySelectorAll('#stage,#bau,#karten button,#wahl p,.pl-menu,button:not([hidden])')].filter(el=>{
          const b=el.getBoundingClientRect();
          return b.width && b.height && b.left<rect.right && b.right>rect.left &&
            b.top<rect.bottom && b.bottom>rect.top && getComputedStyle(el).visibility!=='hidden';
        }).map(el=>[innerWidth,innerHeight,el.id,el.getBoundingClientRect().toJSON(),getComputedStyle(el.parentElement).inset]);
        return {href:home.href,reachable:rect.width>=44 && rect.height>=44 &&
          home.contains(document.elementFromPoint(rect.x+22,rect.y+22)),blocked};
      });
      assert.deepEqual(result,{href:base,reachable:true,blocked:[]});
    }
    await page.goto(base);
    assert.equal(await page.locator('nav a').count(),4);
    assert(await page.evaluate(()=>[...document.images].every(i=>i.naturalWidth)));
    if(process.env.PREVIEW) await page.screenshot({path:process.env.PREVIEW,fullPage:true});
    await page.click('#offline');
    await page.getByText('Alle Spiele offline verfügbar').waitFor();
    await page.context().setOffline(true);
    await page.reload();
    for (const id of ['ampelspiel','zugspiel','dinos','silbenwege']) {
      console.log('Offline:',id);
      await page.click('nav a[href="./'+id+'/"]');
      await page.waitForURL(base+id+'/');
      await page.waitForSelector('#home-link');
      // The stage can fit while its contents are clipped by overflow:hidden.
      const selector={zugspiel:'.lv',ampelspiel:'#karten button',dinos:'#stage',silbenwege:'.grid'}[id];
      await page.evaluate(()=>document.fonts.ready);
      for(const [width,height] of [[2256,1544],[1366,650],[768,1024],[390,844],[320,568],[844,390],[1024,768]]) {
        await page.setViewportSize({width,height});
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
        await checkHome();
        // Short screens may scroll through the worksheet.
        if(id==='silbenwege' && height<600) continue;
        const clipped=await page.locator(selector).evaluateAll(elements=>elements.filter(el=>{
          const box=el.getBoundingClientRect();
          const stage=el.closest('#stage')?.getBoundingClientRect();
          const bottom=Math.min(innerHeight,stage?.bottom??innerHeight);
          return box.width<=0 || box.height<=0 || box.left<-.5 || box.top<-.5 ||
            box.right>innerWidth+.5 || box.bottom>bottom+.5 ||
            (el.matches('.lv') && el.scrollHeight>el.clientHeight+1);
        }).map(el=>[el.id||el.textContent.slice(0,20),el.getBoundingClientRect().bottom]));
        assert.deepEqual(clipped,[],id+' '+width+'x'+height+' '+JSON.stringify(clipped));
      }
      if(id==='ampelspiel'){
        await page.click('[data-ort=stadt]');
        await page.waitForFunction(()=>window.stadt && document.querySelector('#c').width>300);
        await checkHome();
        await page.click('#bCity');
      }
      if(id==='zugspiel'){
        assert.equal(await page.locator('.lv').count(),15);
        await page.click('.lv[data-i="0"]');
        await page.waitForSelector('.pl-menu');
        await checkHome();
        await page.click('.pl-menu');
        const triangles=await page.evaluate(()=>{
          const level=LEVELS[0];
          Film.play(level,Sim.run(level,level.solution),{});
          Film._debugHold(true);
          Film._debugAdvance(15);
          const state=Film._debugState();
          Film.stop();
          return state.tris;
        });
        assert(triangles>0);
      }
      if(id==='dinos'){
        assert.equal(await page.locator('.site').count(),7);
        await page.addStyleTag({content:'.pulse{animation:none!important}'});
        await page.locator('.site[data-id=trike]').click();
        await page.waitForSelector('#dig.on');
        await checkHome();
        await page.click('#digMap');
        await page.waitForSelector('#map.on');
      }
      if(id==='silbenwege'){
        assert.equal(await page.locator('.cell').count(),49);
        await page.click('summary');
        await page.fill('input[name=columns]','6');
        await page.press('input[name=columns]','Enter');
        await page.waitForFunction(()=>document.querySelectorAll('.cell').length===42);
        await page.reload();
        assert.equal(await page.locator('.cell').count(),42);
        await page.click('.new-mission');
        await page.emulateMedia({media:'print'});
        assert(!await page.locator('#home-link').isVisible());
        await page.emulateMedia({media:'screen'});
      }
      await page.click('#home-link');
      await page.waitForURL(base);
      assert.deepEqual(errors,[]);
    }
    await page.setViewportSize({width:390,height:844});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.click('footer a');
    await page.waitForSelector('h2');
    assert.equal(await page.locator('html').getAttribute('lang'),'en');
    await page.click('a[href="LICENSE.txt"]');
    assert.match(await page.locator('body').innerText(),/Apache License\s+Version 2.0, January 2004/);
    assert.deepEqual(errors,[]);
  } finally {await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1}).finally(()=>server.close());
