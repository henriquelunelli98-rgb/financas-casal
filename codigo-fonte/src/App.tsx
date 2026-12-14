import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { AppCtx, type Ctx, type Tab } from './context';
import type { Store } from './data/store';
import { LocalStore } from './data/localStore';
import { SupabaseStore, cloudConfigured, supabase } from './data/supabaseStore';
import { todayISO, ymOf } from './lib/finance';
import type { AppData, Movimento, Transaction } from './lib/types';
import { Icon, Wallpaper } from './components/ui';
import { aplicarAtualizacao } from './lib/atualizacao';
import Home from './screens/Home';
import Lancamentos from './screens/Lancamentos';
import Faturas from './screens/Faturas';
import Metas from './screens/Metas';
import Relatorios from './screens/Relatorios';
import Ajustes, { RecurringSheet } from './screens/Ajustes';
import LancarSheet from './screens/LancarSheet';
import FixaSheet from './screens/FixaSheet';
import { Login, Onboarding } from './screens/Cloud';
import Setup from './screens/Setup';
import { setupVazio } from './lib/setup';

function Main({ store, onSignOut }: { store: Store; onSignOut?: () => void }) {
  const [d, setD] = useState<AppData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('inicio');
  const [ym, setYm] = useState(ymOf(todayISO()));
  const [editor, setEditor] = useState<null | { t?: Transaction }>(null);
  const [fixa, setFixa] = useState<Movimento | null>(null);
  const [fixaBill, setFixaBill] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>();

  const reload = useCallback(async () => {
    try { setD(await store.load()); setError(null); } catch (e) { setError((e as Error).message); }
  }, [store]);

  useEffect(() => {
    reload();
    const stop = store.subscribe(reload);
    const onFocus = () => { if (document.visibilityState === 'visible') reload(); };
    document.addEventListener('visibilitychange', onFocus);
    return () => { stop(); document.removeEventListener('visibilitychange', onFocus); };
  }, [store, reload]);

  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(null), 2600);
  }, []);

  const ctx: Ctx | null = useMemo(() => d && {
    d, store, ym, setYm,
    go: (t: Tab) => { setTab(t); window.scrollTo(0, 0); },
    toast,
    openNew: () => setEditor({}),
    openMov: (m: Movimento) => {
      if (m.kind === 'fixa') setFixa(m);
      else setEditor({ t: d.transactions.find((t) => t.id === m.sourceId) });
    },
    run: async (fn, ok) => {
      try { await fn(); await reload(); if (ok) toast(ok); return true; } catch (e) { toast((e as Error).message); return false; }
    },
  }, [d, store, ym, toast, reload]);

  if (!ctx) {
    return <div className="center-screen">{error ? <><div className="banner">Não foi possível carregar: {error}</div><button className="btn" onClick={reload}>Tentar de novo</button></> : <p className="empty">Carregando…</p>}</div>;
  }

  if (d!.categories.length === 0) {
    const local = store instanceof LocalStore ? store : null;
    const outro = d!.household.nome.split(' & ').find((n) => n && n !== d!.me) ?? '';
    return (
      <Setup
        key={d!.household.id + d!.household.nome}
        inicial={setupVazio(ymOf(todayISO()), d!.me, outro)}
        nomeFixo={!local}
        onDone={async (r) => { await store.applySetup(r); await reload(); setTab('inicio'); setYm(ymOf(todayISO())); toast('Tudo configurado. Bom controle!'); }}
      />
    );
  }

  const nav: { t: Tab | 'novo'; label: string; icon: string }[] = [
    { t: 'inicio', label: 'Início', icon: 'home' },
    { t: 'lancamentos', label: 'Lançamentos', icon: 'list' },
    { t: 'novo', label: 'Lançar', icon: 'plus' },
    { t: 'faturas', label: 'Faturas', icon: 'card' },
    { t: 'relatorios', label: 'Relatórios', icon: 'chart' },
  ];

  return (
    <AppCtx.Provider value={ctx}>
      <div className="app">
        {tab === 'inicio' && <Home />}
        {tab === 'lancamentos' && <Lancamentos />}
        {tab === 'faturas' && <Faturas />}
        {tab === 'metas' && <Metas />}
        {tab === 'relatorios' && <Relatorios />}
        {tab === 'ajustes' && <Ajustes onSignOut={onSignOut} />}
        <nav className="nav" aria-label="Navegação">
          {nav.map((n) => n.t === 'novo' ? (
            <button key="novo" onClick={() => setEditor({})}><span className="plus"><Icon name="plus" color="var(--on-accent)" size={22} /></span>{n.label}</button>
          ) : (
            <button key={n.t} aria-current={tab === n.t ? 'page' : undefined} onClick={() => ctx.go(n.t as Tab)}><Icon name={n.icon} size={22} />{n.label}</button>
          ))}
        </nav>
        {editor && <LancarSheet initial={editor.t} onClose={() => setEditor(null)} />}
        {fixa && <FixaSheet mov={fixa} onClose={() => setFixa(null)} onEditBill={() => { setFixaBill(fixa.sourceId); setFixa(null); }} />}
        {fixaBill && <RecurringSheet bill={d!.recurring.find((r) => r.id === fixaBill)} onClose={() => setFixaBill(null)} />}
        {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
      </div>
    </AppCtx.Provider>
  );
}

function CloudApp() {
  const sb = supabase!;
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [member, setMember] = useState<{ household_id: string; nome: string } | null | undefined>(undefined);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, [sb]);

  const userId = session?.user.id;
  const checkMember = useCallback(() => {
    setMember(undefined);
    SupabaseStore.membership(sb).then(setMember).catch((e) => setErr((e as Error).message));
  }, [sb]);
  useEffect(() => { if (userId) checkMember(); }, [userId, checkMember]);

  const store = useMemo(() => (member ? new SupabaseStore(sb, member.household_id, member.nome) : null), [sb, member]);

  if (err) return <div className="center-screen"><div className="banner">Erro ao conectar: {err}</div><span className="muted">Confira se o arquivo supabase/schema.sql foi executado no projeto.</span></div>;
  if (session === undefined) return <div className="center-screen"><p className="empty">Carregando…</p></div>;
  if (!session) return <Login sb={sb} />;
  if (member === undefined) return <div className="center-screen"><p className="empty">Carregando…</p></div>;
  if (!member || !store) return <Onboarding sb={sb} onDone={checkMember} />;
  return <Main store={store} onSignOut={() => sb.auth.signOut()} />;
}

const localStore = new LocalStore();

function AvisoAtualizacao() {
  const [nova, setNova] = useState(false);
  useEffect(() => {
    const on = () => setNova(true);
    window.addEventListener('nova-versao', on);
    return () => window.removeEventListener('nova-versao', on);
  }, []);
  if (!nova) return null;
  return (
    <div className="update-bar" role="status">
      <span>Tem uma versão nova do app.</span>
      <button onClick={() => void aplicarAtualizacao()}>Atualizar</button>
    </div>
  );
}

export default function App() {
  return (
    <>
      <Wallpaper />
      <AvisoAtualizacao />
      {cloudConfigured ? <CloudApp /> : <Main store={localStore} />}
    </>
  );
}
