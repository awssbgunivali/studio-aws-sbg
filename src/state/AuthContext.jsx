import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { accessFor } from '../lib/access';
import { setCurrentGroup } from '../lib/group';

const AuthContext = createContext(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de <AuthProvider>');
  return ctx;
}

const GROUP_KEY = 'studio:group';
const readChoice = () => { try { return localStorage.getItem(GROUP_KEY) || ''; } catch { return ''; } };

// Grupo em uso: ?grupo=<id ou endereço> na URL (links do Claude e do site), senão o último escolhido, senão o primeiro
function pickGroup(groups) {
  const wanted = new URLSearchParams(window.location.search).get('grupo') || readChoice();
  return groups.find((g) => g.id === wanted || g.slug === wanted) ?? groups[0] ?? null;
}

// Sessão do Supabase (login com GitHub/Google, igual ao site) + perfil + os grupos em que a pessoa tem cargo no
// Estúdio. O cargo (`profile.role`) é o cargo NO GRUPO em uso, lido do banco a cada login: mudar o cargo no painel do
// site vale no próximo acesso. Trocar de grupo recarrega a página (o app inteiro recomeça no outro grupo).
export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [groups, setGroups] = useState([]);
  const [group, setGroup] = useState(null);
  const [status, setStatus] = useState('loading'); // 'loading' | 'signed-out' | 'ready' | 'error'
  const [error, setError] = useState('');

  const loadProfile = useCallback(async (user) => {
    const [{ data, error: err }, { data: mine, error: groupsErr }] = await Promise.all([
      supabase.from('profiles').select('id, full_name, avatar_url, headline, linkedin, github, website').eq('id', user.id).maybeSingle(),
      supabase.rpc('my_studio_groups'),
    ]);
    if (err || groupsErr) {
      setError((err || groupsErr).message);
      setStatus('error');
      return;
    }
    const list = mine ?? [];
    let chosen = pickGroup(list);
    if (chosen) {
      // Redes, mascote e local do grupo: os textos padrão dos materiais saem daqui (lib/groupBrand.js)
      const { data: more } = await supabase.from('groups').select('institution, city, domain, socials, mascot').eq('id', chosen.id).maybeSingle();
      chosen = { ...chosen, ...(more ?? {}) };
    }
    setCurrentGroup(chosen);
    setGroups(list);
    setGroup(chosen);
    const meta = user.user_metadata || {};
    setProfile({
      id: user.id,
      email: user.email,
      name: data?.full_name || meta.full_name || meta.name || user.email,
      avatarUrl: data?.avatar_url || meta.avatar_url || meta.picture || '',
      role: chosen?.role || 'member',
      // Do perfil do site (mural): preenchem capa e encerramento das apresentações
      headline: data?.headline || '',
      linkedin: data?.linkedin || '',
      github: data?.github || '',
      website: data?.website || '',
    });
    setStatus('ready');
  }, []);

  useEffect(() => {
    if (!supabase) {
      setStatus('error');
      setError('Login não configurado: defina VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY no .env.');
      return undefined;
    }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (data.session) loadProfile(data.session.user);
      else setStatus('signed-out');
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === 'SIGNED_OUT' || !s) {
        setProfile(null);
        setGroups([]);
        setGroup(null);
        setCurrentGroup(null);
        setStatus('signed-out');
      } else if (event === 'SIGNED_IN' || event === 'USER_UPDATED') {
        // setTimeout: não chamar o Supabase de dentro do callback (evita travar o cliente)
        setTimeout(() => loadProfile(s.user), 0);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [loadProfile]);

  const signIn = useCallback(async (provider) => {
    setError('');
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: window.location.origin + window.location.pathname },
    });
    if (err) setError(err.message);
  }, []);

  const signOut = useCallback(async () => {
    await supabase?.auth.signOut();
  }, []);

  const selectGroup = useCallback((id) => {
    try { localStorage.setItem(GROUP_KEY, id); } catch { /* sem armazenamento: vale só até recarregar */ }
    // Tira ?grupo= e ?projeto= da URL (eram do grupo anterior) e recomeça no grupo escolhido
    window.location.assign(window.location.pathname);
  }, []);

  const value = useMemo(
    () => ({ session, profile, group, groups, selectGroup, status, error, access: accessFor(profile?.role), signIn, signOut, retry: () => session && loadProfile(session.user) }),
    [session, profile, group, groups, selectGroup, status, error, signIn, signOut, loadProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
