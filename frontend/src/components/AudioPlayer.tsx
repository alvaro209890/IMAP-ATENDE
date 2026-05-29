/**
 * Player de áudio compacto para mensagens de voz no chat.
 */
import { useState, useRef } from 'react';
import { Play, Pause } from 'lucide-react';

interface Props {
  src: string;
}

export default function AudioPlayer({ src }: Props) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [tocando, setTocando] = useState(false);
  const [progresso, setProgresso] = useState(0);
  const [duracao, setDuracao] = useState(0);

  function togglePlay() {
    if (!audioRef.current) return;
    if (tocando) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
    setTocando(!tocando);
  }

  function handleTimeUpdate() {
    if (!audioRef.current) return;
    const pct = (audioRef.current.currentTime / audioRef.current.duration) * 100;
    setProgresso(isNaN(pct) ? 0 : pct);
  }

  function handleLoadedMetadata() {
    if (audioRef.current) {
      setDuracao(audioRef.current.duration);
    }
  }

  function handleEnded() {
    setTocando(false);
    setProgresso(0);
  }

  function handleSeek(e: React.MouseEvent<HTMLDivElement>) {
    if (!audioRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = (e.clientX - rect.left) / rect.width;
    audioRef.current.currentTime = pct * audioRef.current.duration;
  }

  function formatarTempo(seg: number): string {
    if (!seg || isNaN(seg)) return '0:00';
    const m = Math.floor(seg / 60);
    const s = Math.floor(seg % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  }

  return (
    <div style={estilos.container}>
      <audio
        ref={audioRef}
        src={src}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onEnded={handleEnded}
        preload="metadata"
      />
      <button onClick={togglePlay} style={estilos.btnPlay}>
        {tocando ? <Pause size={16} /> : <Play size={16} />}
      </button>
      <div style={estilos.barraContainer} onClick={handleSeek}>
        <div style={{ ...estilos.barraProgresso, width: `${progresso}%` }} />
        {/* Ondas decorativas */}
        <div style={estilos.ondas}>
          {Array.from({ length: 28 }, (_, i) => (
            <div
              key={i}
              style={{
                width: '2px',
                height: `${4 + Math.sin(i * 0.8) * 6 + Math.random() * 4}px`,
                background: progresso > (i / 28) * 100 ? '#1a7f37' : '#ccc',
                borderRadius: '1px',
                flexShrink: 0,
              }}
            />
          ))}
        </div>
      </div>
      <span style={estilos.tempo}>{formatarTempo(duracao)}</span>
    </div>
  );
}

const estilos: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    minWidth: '200px',
    padding: '4px 0',
  },
  btnPlay: {
    background: '#1a7f37',
    color: '#fff',
    border: 'none',
    borderRadius: '50%',
    width: '32px',
    height: '32px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  barraContainer: {
    flex: 1,
    height: '24px',
    position: 'relative',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
  },
  barraProgresso: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    background: 'rgba(26, 127, 55, 0.08)',
    borderRadius: '4px',
    transition: 'width 0.1s',
  },
  ondas: {
    display: 'flex',
    alignItems: 'center',
    gap: '1.5px',
    width: '100%',
    height: '100%',
    position: 'relative',
    zIndex: 1,
  },
  tempo: {
    fontSize: '0.7rem',
    color: '#999',
    minWidth: '30px',
    textAlign: 'right',
    flexShrink: 0,
  },
};
