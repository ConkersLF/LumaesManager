import {spawnSync} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {readFileSync,appendFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const args=process.argv.slice(2);
const testing=args[0]==='--testing';
if(testing)args.shift();
const [action,...rest]=args;
const root=fileURLToPath(new URL('../',import.meta.url));
const file=testing?'.env.testing':'.env';
const configFile=new URL('../'+file,import.meta.url);
const settings=readFileSync(configFile,'utf8');
const expected=testing?'testing':'development';
const lines=settings.split(/\r?\n/).filter(line=>!/^\s*$|^#/.test(line));
const allowed=/^(APP_ENV|ML_MODE|POSTGRES_PASSWORD|MIGRATION_PASSWORD|APP_DB_PASSWORD|REDIS_PASSWORD|SIM_KEY)=[A-Za-z0-9_-]+$/;
const keys=lines.map(line=>line.split('=')[0]);
if(lines.some(line=>!allowed.test(line))||new Set(keys).size!==keys.length||
   !lines.includes('ML_MODE=disabled')||[...keys,'SIM_KEY'].some(key=>process.env[key]!==undefined))
  throw Error('Configuración local incompatible');
if(process.env.NODE_ENV==='production'||(process.env.APP_ENV && process.env.APP_ENV!==expected)||!settings.split(/\r?\n/).includes('APP_ENV='+expected))throw Error('Ambiente no autorizado');
if(action==='test'&&!testing)throw Error('Suite solo en testing');
if(action==='start'&&!/^SIM_KEY=.+$/m.test(settings))appendFileSync(configFile,'\nSIM_KEY='+randomBytes(32).toString('hex')+'\n');
const opts=['compose','--env-file',file,'-p',testing?'lumaes-manager-test-f03':'lumaes-manager','-f','compose.yaml','-f','infrastructure/docker/compose.simulator.yaml'];
if(testing)opts.push('-f','infrastructure/docker/compose.testing.yaml');
opts.push('--profile','simulation');
function compose(...cmd){const r=spawnSync('docker',[...opts,...cmd],{cwd:root,stdio:'inherit'});if(r.status!==0)process.exit(r.status??1)}
if(action==='start'){
  compose('config','--quiet');compose('build','api');compose('up','-d','--wait','postgres','redis');
  compose('run','--rm','--no-deps','migrate');compose('up','-d','--no-build','--wait','api','worker','web','wiremock','localhost');
  compose('exec','-T','api','pnpm','--filter','@lumaes/database','seed');
}else if(action==='stop')compose('stop','wiremock');
else if(action==='status')compose('ps','--all');
else if(['list','run','emit','history','requests','reset','test'].includes(action))compose('exec','-T','api','node','/lab/lab.mjs',action,...rest);
else throw Error('Usar start|stop|status|list|run ID|emit RUN|history RUN|requests|reset|test');
