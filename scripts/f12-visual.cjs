if(process.env.APP_ENV!=='testing'||process.env.ML_MODE!=='disabled')throw Error('testing only');
const {chromium}=require('/runner/node_modules/playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict');
const origin='http://web:3000',id='9007199254740993123',detail='/pedidos/contrato/'+id,monitor='/integracion/mercadolibre?vista=monitoreo';
let stage='login';
(async()=>{
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-proxy-server','--disable-background-networking']});
try{
const p=await browser.newPage({baseURL:origin,viewport:{width:1366,height:768}});
p.setDefaultTimeout(9000);
const calls=[];
p.on('response',r=>{const u=new URL(r.url());if(u.pathname.startsWith('/api/admin/'))calls.push([u.pathname+u.search,r.status()])});
const goto=async url=>{stage=url;const r=await p.goto(url,{waitUntil:'domcontentloaded'});await p.waitForTimeout(350);return r.status()};
const body=()=>p.locator('body').innerText();
const post=(path,data)=>p.evaluate(async ({path,data})=>(await fetch(path,{method:'POST',headers:{'content-type':'application/json'},body:data})).status,{path,data});
const login=async()=>assert.equal(await post('/api/auth/login',fs.readFileSync('/account','utf8')),200);
const logout=async()=>assert.equal(await post('/api/auth/logout','{}'),200);
await goto('/login');await login();

const routes=['/?fuente=contrato','/?fuente=laboratorio','/pedidos?fuente=contrato','/pedidos?fuente=laboratorio',detail,'/pedidos/demo-order-ship-overdue','/productos','/laboratorio','/integracion/mercadolibre?vista=conexion',monitor,'/productos?fuente=laboratorio','/productos?fuente=contrato&vista=plantillas',detail+'?vista=personalizacion','/integracion/mercadolibre?vista=automatizaciones'];
const expected=[/54/,/Laboratorio/,/9007199254740993/,/Pedidos/i,/BAMBU/,/pedido/i,/regla/i,/laboratorio/i,/Mercado Libre/i,/cobertura|missed/i,/reglas/i,/Grabado general/i,/Sin evaluaciones registradas/i,/Confirmadas/i];
let tested=0,fail=0;
for(const [width,height] of [[1366,768],[390,844]]){
 await p.setViewportSize({width,height});
 for(const theme of ['light','dark']){
  await p.evaluate(t=>localStorage.setItem('lumaes-theme',t),theme);
  let n=0;
  for(const url of [...routes,'/login']){
   const code=await goto(url);
   const content=await body();
   if(n<14&&!expected[n].test(content))await p.waitForTimeout(1100);
   const metrics=await p.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,document.documentElement.dataset.theme,document.querySelectorAll('button,a,input').length]);
   await p.keyboard.press('Tab');
   const focus=await p.evaluate(()=>!!document.activeElement&&document.activeElement!==document.body);
   const valid=n===14?await p.locator('#login').isVisible():expected[n].test(await body());
   if(code!==200||!valid||metrics[0]>0||!focus||n<14&&metrics[1]!==theme){
    console.log('observation',width,theme,n,code,valid,metrics,focus);fail++;
   }
   if((width===1920&&theme==='light'&&n===0)||(width===1366&&theme==='dark'&&n===2)||(width===390&&theme==='light'&&n===4)||(width===320&&theme==='dark'&&n===9)||(width===820&&theme==='dark'&&n===6)){

   }
   n++;tested++;
  }
  console.log('matrix',width,theme,n);
 }
}
await logout();
assert.equal(tested,60);assert.equal(fail,0);assert(calls.length>0&&calls.every(c=>c[1]===200));console.log('results',tested,fail,calls.length,calls.filter(c=>c[1]!==200).length);
}finally{await browser.close()}
})().catch(e=>{console.log('FAIL',stage,e.name,e.code||'');process.exitCode=1})
