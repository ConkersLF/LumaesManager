import {it,expect,describe} from 'vitest';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {command,salesCaps} from '../src/operational';

const {decode,exactTicket}=createRequire('/workspace/package.json')('./scripts/f132-broker.cjs');
const grant={op:'salesGrant',expected:0,reason:'PRIVATE_REVIEW',minutes:15,capabilities:[...salesCaps]};
const id=randomUUID();
const activation={phase:'SALES_CONSUME',instance:randomUUID(),request:id,job:id,version:1,principal:'sales-reader',
  scope:'contract:testing:fixture',until:Date.now()+10000};
const packet=(extra:object)=>({body:JSON.stringify({...activation,...extra}),signature:'a'.repeat(86)});
describe('F13.2 private pipeline',()=>{
 it('requires explicit grant',()=>expect(command(grant)).toBe(true));
 it.each([[],['SEND'],['SALES_COUNT'],['*'],['RECEIPT','RECEIPT'],['ADMIN'],['SALES_READ','PRODUCTION']].map(c=>({c})))('rejects excessive or ambiguous grant %#',({c})=>{
  expect(command({...grant,capabilities:c})).toBe(false);
 });
 it.each([{expected:-1},{minutes:61},{minutes:0},{seller:'other'},{epoch:id}])('rejects grant override %#',extra=>{
  expect(command({...grant,...extra})).toBe(false);
 });
 it('accepts minimal references only',()=>{
  const t={id,owner:randomUUID()};
  expect(exactTicket(t)).toBe(true);
  expect(exactTicket({...t,seller:'x'})).toBe(false);
  expect(exactTicket({...t,owner:'not.uuid'})).toBe(false);
  expect(decode(packet({}))).toEqual(activation);
 });
 it.each([{phase:'SEND'},{job:randomUUID()},{version:0},{principal:'OWNER'},{environment:'testing'},
  {phase:'RECEIPT',job:{event:id,topic:'orders_v2',resource:'https://other.invalid/'}},
  {phase:'RECEIPT',job:{event:id,topic:'messages',resource:'12'}}])('rejects unsafe envelope %#',extra=>{
  expect(()=>decode(packet(extra))).toThrow();
 });
});
