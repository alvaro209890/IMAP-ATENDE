/**
 * Hook de notificação sonora — toca um beep quando chega mensagem nova.
 * Usa Web Audio API (sem arquivo de som externo).
 */
import { useCallback, useRef } from 'react';

export function useNotificacao() {
  const ultimoSom = useRef(0);

  const tocarSom = useCallback(() => {
    // Evita tocar várias vezes em sequência (debounce de 1s)
    const agora = Date.now();
    if (agora - ultimoSom.current < 1000) return;
    ultimoSom.current = agora;

    try {
      const ctx = new AudioContext();
      const oscilador = ctx.createOscillator();
      const ganho = ctx.createGain();

      oscilador.connect(ganho);
      ganho.connect(ctx.destination);

      // Dois toques curtos (estilo notificação)
      oscilador.frequency.value = 800;
      oscilador.type = 'sine';
      ganho.gain.value = 0.15;

      oscilador.start(ctx.currentTime);
      ganho.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);
      oscilador.stop(ctx.currentTime + 0.15);

      // Segundo toque
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.frequency.value = 1000;
      osc2.type = 'sine';
      gain2.gain.value = 0.15;
      osc2.start(ctx.currentTime + 0.18);
      gain2.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.33);
      osc2.stop(ctx.currentTime + 0.33);
    } catch {
      // Navegador sem suporte a Web Audio — silencia
    }
  }, []);

  return { tocarSom };
}
