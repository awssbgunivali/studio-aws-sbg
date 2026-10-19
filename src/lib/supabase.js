import { createClient } from '@supabase/supabase-js';
import { authOptions, keepSessionInSync } from './sharedSession';

// Mesmo projeto Supabase do site do AWS Student Builder Groups: mesmas contas (GitHub/Google) e cargos.
// Com VITE_AUTH_COOKIE_DOMAIN, o login também é o mesmo (ver sharedSession.js).
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && key);

export const supabase = isSupabaseConfigured ? createClient(url, key, { auth: authOptions(url) }) : null;

keepSessionInSync(supabase, url);
