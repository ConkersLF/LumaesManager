import { forward } from '../../../../lib/oauth';
export const POST=(req:Request)=>forward(req,'start');
