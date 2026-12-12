import { randomBytes } from 'node:crypto';
import { enabled, forward } from '../../../../lib/oauth';
export const POST=(req:Request)=>forward(req,'callback');

// A cross-site GET may lack the Strict session. Only the next same-origin POST can finish.
export function GET(req:Request) {
  if (!enabled(req)) return new Response(null,{status:404});
  const nonce=randomBytes(20).toString('hex');
  return new Response(`<!doctype html><html lang="es"><meta charset="utf-8">
<title>Autorización de prueba</title>
<p>Proveedor ficticio. Integración real deshabilitada. Sin cuenta comercial vinculada.</p>
<p id="result">Comprobando autorización de prueba…</p>
<script nonce="${nonce}">
const query=location.search.slice(1);
history.replaceState(null,'',location.pathname);
const result=document.getElementById('result');
fetch('/auth/mercadolibre/callback',{method:'POST',redirect:'error',body:query})
.then(r=>{result.textContent=r.ok?'Prueba completada':'Solicitud rechazada. Inicia otra prueba.'})
.catch(()=>{result.textContent='Sin confirmación. Inicia otra prueba.'});
</script></html>`,{headers:{
    'content-type':'text/html; charset=utf-8','cache-control':'no-store','referrer-policy':'no-referrer',
    'content-security-policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    'x-content-type-options':'nosniff',
  }});
}
