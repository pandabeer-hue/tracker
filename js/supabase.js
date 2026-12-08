// Stellt die Verbindung zu Supabase her (Bibliothek kommt per CDN)
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

// Prüft, ob in config.js schon echte Werte stehen
export const istEingerichtet = SUPABASE_URL.startsWith('https://');

export const supabase = istEingerichtet
  ? createClient(SUPABASE_URL, SUPABASE_KEY)
  : null;
