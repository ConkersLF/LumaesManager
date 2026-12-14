import {isContractSalesAuthorizedServer} from './lib/contract-sales-server';
import { NextResponse, type NextRequest } from 'next/server';

// Early redirect only. Pages and route handlers verify the actual server session.
export function proxy(request: NextRequest) {
  if (!request.cookies.has('lumaes_session')) {
    const host = request.headers.get('host');
    const allowed = ['localhost:3000','127.0.0.1:3000'];
    if (process.env.APP_ENV === 'testing') allowed.push('web:3000');
    if (!host || !allowed.includes(host)) return new NextResponse(null,{status:403});
    return NextResponse.redirect('http://' + host + '/login',{status:307,headers:{'Cache-Control':'no-store'}});
  }
  // Deny exclusive pages before React streams a successful shell.
  if(/^\/pedidos\/contrato(?:\/|$)/.test(request.nextUrl.pathname) &&
     !isContractSalesAuthorizedServer(request.headers)){
    return new NextResponse(null,{status:403,headers:{'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}});
  }
  const response=NextResponse.next();
  response.headers.set('Cache-Control','private, no-store');
  return response;
}
export const config = {
  matcher: [
    '/',
    '/pedidos/:path*',
    '/productos/:path*',
    '/integracion/:path*',
    '/laboratorio/:path*',
  ],
};
