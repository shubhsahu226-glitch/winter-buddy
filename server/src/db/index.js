import { createClient } from '@supabase/supabase-js';
import { config } from '../config.js';
import { localStore } from './localStore.js';
import { supabaseStore } from './supabaseStore.js';

let activeStore = config.useSupabase ? supabaseStore : localStore;

// Verify Supabase schema exists on startup; if credentials are valid but schema.sql
// hasn't been run yet, fall back gracefully to local JSON so the app keeps working.
export async function initDatabase() {
  if (!config.useSupabase) {
    activeStore = localStore;
    return { mode: 'local-json', reason: 'Supabase env vars not set' };
  }
  try {
    const sb = createClient(config.supabaseUrl, config.supabaseKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { error } = await sb.from('users').select('id').limit(1);
    if (error) {
      console.warn(
        `\n⚠️  Supabase connected, but schema is missing (${error.message}).` +
          `\n   Run supabase/schema.sql in Supabase Dashboard -> SQL Editor.` +
          `\n   Falling back to local-json store for now so the app works immediately!\n`
      );
      activeStore = localStore;
      return { mode: 'local-json', reason: error.message, supabaseConfigured: true };
    }
    activeStore = supabaseStore;
    return { mode: 'supabase', supabaseConfigured: true };
  } catch (err) {
    console.warn(`\n⚠️  Supabase check failed (${err.message}). Falling back to local-json.\n`);
    activeStore = localStore;
    return { mode: 'local-json', reason: err.message, supabaseConfigured: true };
  }
}

export const db = new Proxy(
  {},
  {
    get(_target, prop) {
      if (prop === 'mode') return activeStore.mode;
      const val = activeStore[prop];
      return typeof val === 'function' ? val.bind(activeStore) : val;
    },
  }
);
