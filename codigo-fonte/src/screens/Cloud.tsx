import { useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { SupabaseStore } from '../data/supabaseStore';
import { Logo } from '../components/ui';

export function Login({ sb }: { sb: SupabaseClient }) {
  const [modo, setModo] = useState<'entrar' | 'criar'>('entrar');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function enviar() {
    setBusy(true); setMsg(null);
    const r = modo === 'entrar'
      ? await sb.auth.signInWithPassword({ email, password: senha })
      : await sb.auth.signUp({ email, password: senha });
    setBusy(false);
    if (r.error) setMsg(r.error.message === 'Invalid login credentials' ? 'E-mail ou senha incorretos.' : r.error.message);
    else if (modo === 'criar' && !r.data.session) setMsg('Conta criada! Confirme pelo link enviado ao seu e-mail e depois entre.');
  }

  return (
    <div className="center-screen">
      <Logo size={56} />
      <h1>Finanças do Casal</h1>
      <p className="small" style={{ color: 'var(--ink-2)', margin: 0 }}>Cada um entra com o próprio e-mail. O dinheiro é um só.</p>
      <div className="seg" role="group" aria-label="Acesso">
        <button aria-pressed={modo === 'entrar'} onClick={() => setModo('entrar')}>Entrar</button>
        <button aria-pressed={modo === 'criar'} onClick={() => setModo('criar')}>Criar conta</button>
      </div>
      <div className="field"><label htmlFor="email">E-mail</label><input id="email" className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
      <div className="field"><label htmlFor="senha">Senha</label><input id="senha" className="input" type="password" autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'} value={senha} onChange={(e) => setSenha(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && enviar()} /></div>
      {modo === 'criar' && <span className="muted">Senha com pelo menos 6 caracteres.</span>}
      <button className="btn" disabled={busy || !email || senha.length < 6} onClick={enviar}>{busy ? 'Aguarde…' : modo === 'entrar' ? 'Entrar' : 'Criar conta'}</button>
      {msg && <div className="banner" role="status">{msg}</div>}
    </div>
  );
}

export function Onboarding({ sb, onDone }: { sb: SupabaseClient; onDone: () => void }) {
  const [modo, setModo] = useState<'criar' | 'entrar'>('criar');
  const [meuNome, setMeuNome] = useState('');
  const [outroNome, setOutroNome] = useState('');
  const [codigo, setCodigo] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function confirmar() {
    setBusy(true); setMsg(null);
    try {
      if (modo === 'criar') {
        await SupabaseStore.createHousehold(sb, meuNome.trim(), outroNome.trim());
      } else {
        await SupabaseStore.joinHousehold(sb, codigo, meuNome.trim());
      }
      onDone();
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const ok = meuNome.trim() && (modo === 'criar' ? outroNome.trim() : codigo.trim().length >= 4);
  return (
    <div className="center-screen">
      <h1>Bem-vindo(a)!</h1>
      <div className="seg" role="group" aria-label="Opção">
        <button aria-pressed={modo === 'criar'} onClick={() => setModo('criar')}>Começar o controle</button>
        <button aria-pressed={modo === 'entrar'} onClick={() => setModo('entrar')}>Tenho um convite</button>
      </div>
      <div className="field"><label htmlFor="meu">Seu nome</label><input id="meu" className="input" value={meuNome} onChange={(e) => setMeuNome(e.target.value)} /></div>
      {modo === 'criar' ? (
        <>
          <div className="field"><label htmlFor="outro">Nome do cônjuge</label><input id="outro" className="input" value={outroNome} onChange={(e) => setOutroNome(e.target.value)} /></div>
          <span className="muted">Em seguida vem a configuração (cartões, saldo, contas fixas e metas). Depois, o código de convite para o cônjuge entrar fica em Ajustes.</span>
        </>
      ) : (
        <div className="field"><label htmlFor="cod">Código de convite</label><input id="cod" className="input" style={{ letterSpacing: 3, textTransform: 'uppercase' }} value={codigo} onChange={(e) => setCodigo(e.target.value)} /></div>
      )}
      <button className="btn" disabled={!ok || busy} onClick={confirmar}>{busy ? 'Aguarde…' : 'Continuar'}</button>
      {msg && <div className="banner" role="status">{msg}</div>}
      <button className="link" onClick={() => sb.auth.signOut()}>Sair</button>
    </div>
  );
}
