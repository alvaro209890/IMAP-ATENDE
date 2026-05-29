import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { config } from '../config';

// Cliente com service_role — bypassa RLS. Usar APENAS no backend.
export const supabase: SupabaseClient = createClient(
  config.supabaseUrl,
  config.supabaseServiceKey,
  {
    auth: { persistSession: false },
  }
);
