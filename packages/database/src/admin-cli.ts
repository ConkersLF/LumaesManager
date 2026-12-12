import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { databaseUrl, localResources } from '@lumaes/config';
import { openDatabase } from './index';
import { provision } from './admin';

async function main() {
  const action = process.argv[2];
  if (process.argv.length !== 3 || !['create','recover'].includes(action) ||
      !process.stdin.isTTY || !process.stdout.isTTY) throw Error();
  const {environment, dbName} = localResources();
  const url = databaseUrl();
  const output = new Writable({write(_chunk,_encoding,done) { done(); }});
  const rl = createInterface({input:process.stdin,output,terminal:true,historySize:0});
  const ask = (label: string) => { process.stdout.write(label); return rl.question(''); };
  try {
    const target = await ask('Escriba ' + environment + '/' + dbName + ' para confirmar destino: ');
    if (target !== environment + '/' + dbName) throw Error();
    const login = await ask('\nUsuario (entrada oculta): ');
    const password = await ask('\nContraseña (15 caracteres como mínimo): ');
    if (password !== await ask('\nRepita la contraseña: ')) throw Error();
    const db = openDatabase(url);
    try {
      await provision(db,action,login,password);
      console.log(action === 'create' ? '\nAdministrador creado.' : '\nAcceso recuperado y sesiones revocadas.');
    } finally { await db.$disconnect(); }
  } finally { rl.close(); }
}
void main().catch(() => {
  console.error('\nOperación rechazada. Revise TTY, destino, datos y estado del administrador.');
  process.exitCode=1;
});
