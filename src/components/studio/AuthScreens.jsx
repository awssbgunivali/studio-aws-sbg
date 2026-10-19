import { useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, KeyRound, Loader2, LogOut, RefreshCw, ShieldAlert } from 'lucide-react';
import { PLATFORM_NAME, SITE_URL } from '../../lib/access';
import { useAuth } from '../../state/AuthContext';
import { ROLE_LABELS } from '../../lib/access';
import SbgIcon from '../SbgIcon';

// Telas de acesso do Studio no MESMO visual do login do site do AWS Student Builder Groups (grade de
// células, painéis mesclados, títulos em mono, botões em bloco). Estilos em index.css (.sbg-auth).

// Paths do simple-icons.org (CC0)
const GITHUB = 'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12';
const GOOGLE = 'M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z';
const Brand = ({ className }) => <SbgIcon className={className} />;

/** Altura arredondada para células inteiras (a borda de baixo cai numa linha da grade) */
function SnapBox({ className = '', children }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const snap = () => {
      const cell = el.closest('.sbg-auth')?.getBoundingClientRect().width / Number(getComputedStyle(el).getPropertyValue('--cols') || 8);
      el.style.minHeight = '';
      if (cell) el.style.minHeight = `${Math.ceil(el.offsetHeight / cell - 0.02) * cell}px`;
    };
    snap();
    const ro = new ResizeObserver(snap);
    ro.observe(document.body);
    return () => ro.disconnect();
  }, []);
  return <div ref={ref} className={className}>{children}</div>;
}

// Posição em células (colunas/linhas): x, y a partir do canto; bloco decorativo ou "flash"
const at = (x, y) => ({ left: `calc(var(--cell) * ${x})`, top: `calc(var(--cell) * ${y})` });
const atBottom = (x, y) => ({ left: `calc(var(--cell) * ${x})`, bottom: `calc(var(--cell) * ${y})` });

function Shell({ heading, intro, title, children }) {
  return (
    <main className="sbg-auth">
      {/* Células que acendem no fundo (só no desktop, como no site) */}
      <div className="hidden xl:block" aria-hidden="true">
        {[[3, 6, 0], [9, 10, 1.4], [16, 1, 2.8], [22, 8, 4.2], [14, 12, 5.6]].map(([x, y, d]) => (
          <span key={`${x}-${y}`} className="flash" style={{ ...at(x, y), animationDelay: `${d}s`, backgroundColor: 'rgba(173,92,255,0.18)' }} />
        ))}
      </div>

      <div className="sbg-auth-grid">
        {/* Voltar para o site (como o "Voltar" do login do site) */}
        {SITE_URL && (
          <a
            href={SITE_URL}
            aria-label="Voltar ao site"
            title="Voltar ao site"
            className="panel col-start-1 col-span-3 md:col-start-2 md:col-span-3 xl:col-start-5 xl:col-span-3 row-start-1 flex items-center gap-2 px-[calc(var(--cell)*0.3)] label !text-sm hover:bg-[var(--bg-hover)] hover:text-[var(--primary)] group"
          >
            <ArrowLeft size={16} className="shrink-0 group-hover:-translate-x-1 transition-transform" />
            <span className="truncate">Voltar</span>
          </a>
        )}

        {/* Marca */}
        <div className={`panel row-start-1 flex items-stretch ${SITE_URL ? 'col-start-4 col-span-5 md:col-start-5 md:col-span-5 xl:col-start-8 xl:col-span-4' : 'col-start-1 col-span-5 md:col-start-2 md:col-span-5 xl:col-start-5 xl:col-span-4'}`}>
          <span className="flex items-center justify-center shrink-0 w-[var(--cell)] bg-[var(--primary)] text-[var(--ink)]">
            <Brand className="w-1/2 h-1/2" />
          </span>
          <span className="self-center px-3 leading-tight min-w-0">
            <span className="block title !text-base truncate">Studio</span>
            <span className="block label muted truncate">{PLATFORM_NAME}</span>
          </span>
        </div>

        {/* Boas-vindas (desktop) */}
        <div className="panel hidden xl:flex flex-col col-start-5 col-span-7 row-start-3 row-span-6 p-[calc(var(--cell)*0.5)]">
          <Brand className="w-[calc(var(--cell)*0.8)] h-[calc(var(--cell)*0.8)] text-[var(--primary)] mb-[var(--cell)]" />
          <h2 className="display mb-6">{heading}</h2>
          <p className="muted leading-relaxed">{intro}</p>
        </div>

        {/* Formulário */}
        <section className="panel t-light self-start col-start-1 col-span-8 md:col-start-2 md:col-span-14 xl:col-start-12 xl:col-span-9 row-start-3" aria-labelledby="auth-title">
          <div className="min-h-[var(--cell)] flex items-center px-[calc(var(--cell)*0.3)] shadow-[inset_0_-1px_0_var(--line)]">
            <h1 id="auth-title" className="title">{title}</h1>
          </div>
          <SnapBox className="p-[calc(var(--cell)*0.3)]">
            {/* No celular e tablet a mensagem de boas-vindas entra aqui */}
            <p className="xl:hidden muted text-sm leading-relaxed mb-5">{intro}</p>
            {children}
          </SnapBox>
        </section>
      </div>

      {/* Blocos coloridos, como no login do site */}
      <span className="deco hidden xl:block bg-[var(--magenta)]" style={{ ...at(21, 3), width: 'calc(var(--cell) * 2)', height: 'calc(var(--cell) * 2)' }} aria-hidden="true" />
      <span className="deco hidden xl:block bg-[var(--magenta)]" style={at(20, 5)} aria-hidden="true" />
      <span className="deco hidden xl:block bg-[var(--primary)]" style={atBottom(1, 2)} aria-hidden="true" />
      <span className="deco hidden xl:block bg-[var(--primary)]" style={atBottom(2, 1)} aria-hidden="true" />
      <span className="deco xl:hidden bg-[var(--magenta)]" style={atBottom(7, 0)} aria-hidden="true" />
      <span className="deco xl:hidden bg-[var(--magenta)]" style={atBottom(6, 1)} aria-hidden="true" />
    </main>
  );
}

export function LoadingScreen() {
  return (
    <main className="sbg-auth grid place-items-center" aria-busy="true">
      <Loader2 className="w-6 h-6 animate-spin text-[var(--primary)]" aria-label="Carregando" />
    </main>
  );
}

export function LoginScreen() {
  const { signIn, error } = useAuth();
  const [loading, setLoading] = useState(null);
  const go = async (provider) => {
    setLoading(provider);
    await signIn(provider);
    // Se deu certo, o navegador já está indo para o GitHub/Google; só volta o botão em caso de erro
    setTimeout(() => setLoading(null), 4000);
  };

  return (
    <Shell
      title="Entrar no Studio"
      heading={<>Create.<br />Present.</>}
      intro="Posts, banners e apresentações no visual do AWS Student Builder Groups. Use a mesma conta do site: o acesso é liberado para o líder, o core team e palestrantes de cada grupo."
    >
      <p className="text-sm muted leading-relaxed flex gap-2 mb-5">
        <KeyRound size={15} className="shrink-0 mt-0.5 text-[#7300e5]" /> Entre com a conta que você usa no site (GitHub ou Google). Sem senha.
      </p>
      <div className="space-y-3">
        <button type="button" onClick={() => go('github')} disabled={loading !== null} className="gbtn gbtn-ink">
          Continuar com GitHub
          {loading === 'github' ? <Loader2 size={18} className="animate-spin" /> : <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="currentColor" aria-hidden="true"><path d={GITHUB} /></svg>}
        </button>
        <button type="button" onClick={() => go('google')} disabled={loading !== null} className="gbtn gbtn-line">
          Continuar com Google
          {loading === 'google' ? <Loader2 size={18} className="animate-spin" /> : <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="currentColor" aria-hidden="true"><path d={GOOGLE} /></svg>}
        </button>
      </div>
      {error && <p className="mt-4 text-sm text-[#d92d20]" role="alert">{error}</p>}
      <p className="mt-6 text-sm muted leading-relaxed">
        Primeira vez? Entre por aqui mesmo: a conta é criada como membro, e o líder libera o acesso no painel do site (Membros → cargo).
      </p>
    </Shell>
  );
}

export function NoAccessScreen() {
  const { profile, signOut, retry } = useAuth();
  return (
    <Shell title="Acesso ainda não liberado" heading={<>Almost<br />there.</>} intro="O Studio é liberado para o líder, o core team e palestrantes de cada grupo. Entre com a mesma conta do site.">
      <p className="text-sm leading-relaxed flex gap-2 mb-5">
        <ShieldAlert size={16} className="shrink-0 mt-0.5 text-[#d92d20]" />
        <span>
          Você entrou como <strong>{profile?.name}</strong> ({ROLE_LABELS[profile?.role] || 'Membro'}). Peça ao líder do grupo para mudar o seu cargo no painel do site.
        </span>
      </p>
      <div className="space-y-3">
        <button type="button" className="gbtn gbtn-primary" onClick={retry}>Já fui liberado <RefreshCw size={16} /></button>
        <button type="button" className="gbtn gbtn-line" onClick={signOut}>Sair <LogOut size={16} /></button>
      </div>
    </Shell>
  );
}

export function AuthErrorScreen() {
  const { error, retry, signOut } = useAuth();
  return (
    <Shell title="Não foi possível entrar" heading={<>Oops.</>} intro="Algo deu errado ao conectar com a sua conta.">
      <p className="text-sm muted break-words mb-5" role="alert">{error}</p>
      <div className="space-y-3">
        <button type="button" className="gbtn gbtn-primary" onClick={retry}>Tentar de novo <RefreshCw size={16} /></button>
        <button type="button" className="gbtn gbtn-line" onClick={signOut}>Sair <LogOut size={16} /></button>
      </div>
    </Shell>
  );
}
