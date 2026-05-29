/**
 * Configuração centralizada do backend.
 * Carrega variáveis do .env e falha rápido se alguma obrigatória estiver ausente.
 */
import dotenv from 'dotenv';
dotenv.config();

function exigir(nome: string): string {
  const valor = process.env[nome];
  if (!valor) {
    throw new Error(`Variável de ambiente obrigatória não definida: ${nome}`);
  }
  return valor;
}

export const config = {
  port: parseInt(process.env.PORT || '3000', 10),
  supabaseUrl: exigir('SUPABASE_URL'),
  supabaseServiceKey: exigir('SUPABASE_SERVICE_ROLE_KEY'),
  groqApiKey: process.env.GROQ_API_KEY || '',
  nomeEmpresa: process.env.NOME_EMPRESA || 'Empresa',
} as const;
