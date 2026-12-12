'use client';

import { useState, type FormEvent } from 'react';
import { LumaesLogoMark } from '../../components/AppShell';
import styles from './login.module.css';

export default function LoginPage() {
  const [visible,setVisible] = useState(false);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState(false);

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true);
    setError(false);
    try {
      const response = await fetch('/api/auth/login',{
        method:'POST', redirect:'error', headers:{'content-type':'application/json'},
        body:JSON.stringify({login:fields.get('login'),password:fields.get('password')}),
      });
      if (response.ok) { window.location.replace('/'); return; }
    } catch { /* The same error is used for all rejected attempts. */ }
    form.reset();
    setVisible(false);
    setError(true);
    setBusy(false);
  }

  return <main className={styles.canvas}>
    <div className={styles.panel}>
      <div className={styles.logo}><LumaesLogoMark /><div>LUMAES<small>MANAGER</small></div></div>
      <h1>Iniciar sesión</h1>
      <p>Accede al panel de administración del taller.</p>
      <form method="post" onSubmit={submit}>
        <label htmlFor="login">Usuario</label>
        <input id="login" name="login" autoComplete="username" autoCapitalize="none" required maxLength={64} />
        <label htmlFor="password">Contraseña</label>
        <div className={styles.password}>
          <input id="password" name="password" autoComplete="current-password" type={visible?'text':'password'} required maxLength={256}/>
          <button type="button" onClick={()=>setVisible(!visible)} aria-pressed={visible}>{visible?'Ocultar':'Mostrar'}</button>
        </div>
        {error && <div role="alert" className={styles.alert}>No se pudo iniciar sesión. Verifica tus datos o inténtalo más tarde.</div>}
        <button type="submit" disabled={busy} className={styles.submit}>
          {busy?'Verificando…':'Iniciar sesión'}
          <svg width="19" height="19" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>
        </button>
      </form>
    </div>
  </main>;
}
