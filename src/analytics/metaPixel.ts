// Píxel de Meta para medir la campaña: visitas, registros y suscripciones.
const PIXEL_ID = '1727109092750735';

type Fbq = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[];
  push: Fbq;
  loaded: boolean;
  version: string;
};

declare global {
  interface Window {
    fbq?: Fbq;
    _fbq?: Fbq;
  }
}

// Las páginas de reserva las usan los clientes de cada profesional, no los de Stetik.
const isTrackedPath = (path: string) => !path.startsWith('/reservar/');

const loadPixel = () => {
  if (window.fbq || import.meta.env.DEV) return;
  const fbq = function (...args: unknown[]) {
    if (fbq.callMethod) fbq.callMethod(...args);
    else fbq.queue.push(args);
  } as Fbq;
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = '2.0';
  fbq.queue = [];
  window.fbq = fbq;
  window._fbq = fbq;

  fbq('init', PIXEL_ID);

  // El script de Meta (~90 KB) se descarga cuando la página ya terminó de cargar.
  // Mientras tanto los eventos quedan en la cola de fbq y se envían igual.
  const inject = () => {
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://connect.facebook.net/en_US/fbevents.js';
    document.head.appendChild(script);
  };
  const whenIdle = () =>
    window.requestIdleCallback ? window.requestIdleCallback(inject, { timeout: 3000 }) : window.setTimeout(inject, 1500);
  if (document.readyState === 'complete') whenIdle();
  else window.addEventListener('load', whenIdle, { once: true });
};

export const trackPageView = (path: string) => {
  if (!isTrackedPath(path)) return;
  loadPixel();
  window.fbq?.('track', 'PageView');
};

export const trackEvent = (event: string, params?: Record<string, unknown>) => {
  if (!isTrackedPath(window.location.pathname)) return;
  loadPixel();
  window.fbq?.('track', event, params);
};

// Eventos propios del embudo (ver registro, intento, error) para saber dónde se cae la gente.
export const trackCustomEvent = (event: string, params?: Record<string, unknown>) => {
  if (!isTrackedPath(window.location.pathname)) return;
  loadPixel();
  window.fbq?.('trackCustom', event, params);
};
