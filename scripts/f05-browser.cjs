// External Playwright runner, attached only to the private testing network.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const web='http://web:3000',fake='http://oauthfake:8080';
const callback=web+'/auth/mercadolibre/callback';
(async()=>{
  assert(process.env.APP_ENV==='testing' && process.env.ML_MODE==='disabled');
  const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking']});
  try {
    const page=await browser.newPage();
    const seen=[];
    let query='';
    await page.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url());
      if(![web,fake].includes(url.origin))return route.abort();
      if(url.origin+url.pathname===callback){
        const session=(await req.headerValue('cookie')??'').includes('lumaes_session=');
        seen.push([req.method(),session]);
        if(req.method()==='GET')query=url.search.slice(1);
      }
      await route.continue();
    });
    await page.goto(web+'/');
    await page.locator('#login').fill(process.env.QA_LOGIN);
    await page.locator('#password').fill(process.env.QA_PASS);
    await page.locator('button[type=submit]').click();
    await page.waitForURL(web+'/');
    const session=(await page.context().cookies()).find(c=>c.name==='lumaes_session');
    assert(session?.httpOnly && session.sameSite==='Strict');
    const start=async()=>{
      await page.evaluate(async()=>{
        const r=await fetch('/auth/mercadolibre/start',{method:'POST',body:'start'});
        if(!r.ok)throw Error();
        location.assign((await r.json()).url);
      });
      await page.waitForURL(fake+'/authorization**');
      await page.locator('a').waitFor();
    };
    await start();
    const foreign=await browser.newPage();
    const ticket=await page.locator('a').getAttribute('href');
    assert(/^\/confirm\/[\w-]{43}$/.test(ticket));
    const redir=await page.request.get(fake+ticket,{maxRedirects:0});
    const link=redir.headers().location;
    assert(redir.status()===303 && link.startsWith(callback+'?'));
    await foreign.goto(link);
    await foreign.getByText(/Solicitud rechazada/).waitFor();
    assert(!(await foreign.context().cookies()).some(c=>c.name==='lumaes_session'));
    await foreign.close();
    console.log('PASS foreign browser rejected');
    await page.evaluate(url=>location.assign(url),link);
    await page.getByText('Prueba completada').waitFor();
    assert(page.url()===callback && query.length>80);
    assert.deepEqual(seen,[['GET',false],['POST',true]]);
    console.log('PASS Strict absent on external GET and restored on same-origin POST');
    await start();
    await page.locator('a').click();
    await page.getByText('Prueba completada').waitFor();
    assert(page.url()===callback);
    console.log('PASS native 303 confirmation');
    await start();
    const logout=await page.request.post(web+'/api/auth/logout',{headers:{origin:web},data:{}});
    assert(logout.ok());
    await page.locator('a').click();
    await page.getByText(/Solicitud rechazada/).waitFor();
    assert((await page.request.get(web+'/api/auth/session')).status()===401);
    console.log('PASS logout blocks callback');
  }finally{await browser.close()}
})().catch(e=>{console.error('FAIL browser',e.name,e.stack.match(/f05-browser.cjs:\d+/g)?.at(-1));process.exitCode=1});
