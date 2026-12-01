import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BellRing, Check, MessageCircle, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { getNotificationSettings, saveNotificationSettings } from '../../firebase/booking';
import { usePlan } from '../../context/PlanContext';
import { toWhatsAppNumber } from '../../utils/whatsapp';
import { trackCustomEvent } from '../../analytics/metaPixel';

interface WhatsAppAlertsCardProps {
  uid: string;
  /** Avisa al panel cuando el número queda guardado (para los primeros pasos). */
  onSaved?: () => void;
}

// Muestra el número tal como lo escribió la persona, o con formato si son 10 dígitos.
const prettyPhone = (phone: string) => {
  const d = phone.replace(/\D/g, '');
  return d.length === 10 ? `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : phone;
};

// El número del profesional: el bot de Stetik le escribe ahí cuando agendan, confirman o cancelan.
export const WhatsAppAlertsCard = ({ uid, onSaved }: WhatsAppAlertsCardProps) => {
  const { isPremium } = usePlan();
  const [loaded, setLoaded] = useState(false);
  const [savedPhone, setSavedPhone] = useState('');
  const [savedEnabled, setSavedEnabled] = useState(false);
  const [editing, setEditing] = useState(false);
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getNotificationSettings(uid)
      .then((settings) => {
        if (!active) return;
        setSavedPhone(settings?.phone ?? '');
        setSavedEnabled(!!settings?.whatsappEnabled);
        setPhone(settings?.phone ?? '');
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [uid]);

  if (!loaded) return null;

  const configured = savedEnabled && !!toWhatsAppNumber(savedPhone);

  const save = async () => {
    const trimmed = phone.trim();
    const digits = trimmed.replace(/\D/g, '');
    if (!toWhatsAppNumber(trimmed) || digits.length < 10) {
      setError('Escribe tu celular completo, por ejemplo 300 123 4567.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await saveNotificationSettings({ userId: uid, phone: trimmed, whatsappEnabled: true });
      setSavedPhone(trimmed);
      setSavedEnabled(true);
      setEditing(false);
      trackCustomEvent('WhatsAppAlertsSaved');
      toast.success('Listo. Te avisaremos por WhatsApp.');
      onSaved?.();
    } catch {
      setError('No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.');
    } finally {
      setSaving(false);
    }
  };

  const turnOff = async () => {
    setSaving(true);
    try {
      await saveNotificationSettings({ userId: uid, phone: savedPhone, whatsappEnabled: false });
      setSavedEnabled(false);
      toast.success('Avisos por WhatsApp desactivados');
    } catch {
      toast.error('No se pudo guardar el cambio');
    } finally {
      setSaving(false);
    }
  };

  // Ya configurado: una línea compacta con opción de cambiarlo.
  if (configured && !editing) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-green-200 bg-green-50 p-3 dark:border-green-800 dark:bg-green-900/20">
        <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300">
          <Check className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1 text-left">
          <span className="block text-sm font-semibold text-warm-900 dark:text-white">
            Avisos por WhatsApp a {prettyPhone(savedPhone)}
          </span>
          <span className="block text-xs text-warm-600 dark:text-warm-400">
            {isPremium
              ? 'Te escribimos cuando te agendan y cuando confirman o cancelan.'
              : 'Se envían con Premium. Tu número queda guardado.'}
          </span>
        </span>
        <button
          type="button"
          onClick={() => setEditing(true)}
          aria-label="Cambiar número"
          className="rounded-full p-2 text-warm-500 hover:bg-white dark:hover:bg-warm-800"
        >
          <Pencil className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <section className="rounded-2xl border border-primary-200 bg-white p-4 text-left shadow-sm dark:border-primary-800 dark:bg-warm-800">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300">
          <BellRing className="h-5 w-5" />
        </span>
        <div>
          <h2 className="text-base font-semibold text-warm-900 dark:text-white">Recibe avisos en tu WhatsApp</h2>
          <p className="mt-0.5 text-sm text-warm-600 dark:text-warm-400">
            Te escribimos cuando un cliente agenda por tu link y cuando confirma o cancela su cita.
          </p>
        </div>
      </div>

      <form
        className="mt-3 flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <div className="relative flex-1">
          <MessageCircle className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-warm-400" />
          <input
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="Tu celular, ej. 300 123 4567"
            value={phone}
            maxLength={30}
            onChange={(e) => {
              setPhone(e.target.value);
              setError('');
            }}
            className="input h-11 pl-9 text-base"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="h-11 rounded-xl bg-green-600 px-4 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-60"
        >
          {saving ? 'Guardando…' : 'Guardar'}
        </button>
      </form>
      {error && <p className="mt-2 text-sm text-red-600 dark:text-red-400">{error}</p>}

      <p className="mt-2 text-xs text-warm-500 dark:text-warm-400">
        Los mensajes a tus clientes salen del WhatsApp oficial de Stetik con el nombre de tu negocio.
        {!isPremium && (
          <>
            {' '}Los avisos se envían con{' '}
            <Link to="/plans" className="font-semibold text-primary-600 underline">Premium</Link>.
          </>
        )}
      </p>

      {editing && (
        <div className="mt-2 flex gap-3 text-sm">
          <button type="button" onClick={() => setEditing(false)} className="text-warm-600 hover:underline dark:text-warm-300">
            Cancelar
          </button>
          <button type="button" onClick={() => void turnOff()} disabled={saving} className="text-red-600 hover:underline">
            Desactivar avisos
          </button>
        </div>
      )}
    </section>
  );
};
