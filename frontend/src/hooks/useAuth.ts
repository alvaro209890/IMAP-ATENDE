import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { User } from '@supabase/supabase-js';

interface Atendente {
  id: string;
  nome: string;
  funcao: string | null;
  setor_id: string | null;
  setor_nome?: string;
  eh_recepcao: boolean;
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [atendente, setAtendente] = useState<Atendente | null>(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        carregarAtendente(session.user.id);
      } else {
        setCarregando(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        carregarAtendente(session.user.id);
      } else {
        setAtendente(null);
        setCarregando(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  async function carregarAtendente(userId: string) {
    const { data } = await supabase
      .from('atendentes')
      .select('id, nome, funcao, setor_id, setores(nome)')
      .eq('id', userId)
      .single();

    if (data) {
      const setorNome = (data as any).setores?.nome || '';
      setAtendente({
        id: data.id,
        nome: data.nome,
        funcao: data.funcao,
        setor_id: data.setor_id,
        setor_nome: setorNome,
        eh_recepcao: setorNome === 'Recepção',
      });
    }
    setCarregando(false);
  }

  async function login(email: string, senha: string) {
    const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
    return error;
  }

  async function logout() {
    await supabase.auth.signOut();
  }

  return { user, atendente, carregando, login, logout };
}
