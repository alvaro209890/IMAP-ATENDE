/**
 * Preview de imagem com lightbox (clique para ampliar em tela cheia).
 */
import { useState } from 'react';
import { X, Download } from 'lucide-react';

interface Props {
  src: string;
  alt?: string;
}

export default function ImagemLightbox({ src, alt = '' }: Props) {
  const [aberto, setAberto] = useState(false);

  return (
    <>
      <img
        src={src}
        alt={alt}
        onClick={() => setAberto(true)}
        style={estilos.thumbnail}
      />
      {aberto && (
        <div style={estilos.overlay} onClick={() => setAberto(false)}>
          <div style={estilos.controles}>
            <a
              href={src}
              target="_blank"
              rel="noopener noreferrer"
              style={estilos.btnControle}
              onClick={(e) => e.stopPropagation()}
              title="Abrir em nova aba"
            >
              <Download size={20} />
            </a>
            <button onClick={() => setAberto(false)} style={estilos.btnControle}>
              <X size={20} />
            </button>
          </div>
          <img
            src={src}
            alt={alt}
            style={estilos.imagemFull}
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </>
  );
}

const estilos: Record<string, React.CSSProperties> = {
  thumbnail: {
    maxWidth: '220px',
    maxHeight: '220px',
    borderRadius: '6px',
    cursor: 'pointer',
    objectFit: 'cover',
    transition: 'opacity 0.15s',
  },
  overlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(0,0,0,0.85)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
    cursor: 'pointer',
  },
  controles: {
    position: 'absolute',
    top: '16px',
    right: '16px',
    display: 'flex',
    gap: '8px',
  },
  btnControle: {
    background: 'rgba(255,255,255,0.15)',
    border: 'none',
    color: '#fff',
    borderRadius: '8px',
    padding: '8px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    textDecoration: 'none',
  },
  imagemFull: {
    maxWidth: '90vw',
    maxHeight: '90vh',
    objectFit: 'contain',
    borderRadius: '4px',
    cursor: 'default',
  },
};
