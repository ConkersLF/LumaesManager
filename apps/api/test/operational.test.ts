import {describe,it,expect} from 'vitest';
import {randomUUID} from 'node:crypto';
import {command,ticket} from '../src/operational';

describe('F13.1 private authority',()=>{
 const grant={op:'grant',expected:1,minutes:30,reason:'PRIVATE_REVIEW',capability:'SALES_COUNT'};
 it('accepts only explicit bounded grants',()=>expect(command(grant)).toBe(true));
 it.each([{minutes:0},{minutes:61},{minutes:1.5},{seller:'other'},{expected:-1},{capability:'*'},
  {capability:'SEND'},{reason:'arbitrary'},{generation:randomUUID()},{op:'register'}])('rejects invalid grants %#',change=>{
  expect(command({...grant,...change})).toBe(false);
 });
 it('separates administrative and execution contracts',()=>{
  const data={principal:'sales-reader',instance:randomUUID(),job:randomUUID(),scope:'test',
   version:2,capability:'SALES_COUNT',phase:'reserve' as const,until:Date.now()+5000};
  expect(ticket(data)).toBe(true);
  expect(command(data)).toBe(false);
  expect(ticket({...data,principal:'OWNER'})).toBe(false);
  expect(ticket({...data,instance:'fake'})).toBe(false);
 });
 it('bounds history and requires a revoke reason',()=>{
  expect(command({op:'history',page:0})).toBe(false);
  expect(command({op:'revoke',expected:2})).toBe(false);
  expect(command({op:'revoke',expected:2,reason:'OWNER_STOP'})).toBe(true);
 });
});
