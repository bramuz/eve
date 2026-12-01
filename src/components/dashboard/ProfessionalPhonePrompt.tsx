import { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';
import { getNotificationSettings } from '../../firebase/booking';
import { WhatsAppAlertsCard } from './WhatsAppAlertsCard';

interface ProfessionalPhonePromptProps {
  uid: string;
  onSaved: () => void;
}

// "Ahora no" lo oculta hasta el día siguiente; vuelve a pedirlo mientras no esté guardado.
const snoozeKey = (uid: string) => `phonePromptSnoozed:${uid}`;
const today = () => new Date().toISOString().slice(0, 10);

const isSnoozed = (uid: string) => {
  try {
    return localStorage.getItem(snoozeKey(uid)) === today();
  } catch {
    return false;
  }
};

// Al entrar, si el profesional no ha guardado su celular, se lo pedimos para que le lleguen los avisos del bot.
export const ProfessionalPhonePrompt = ({ uid, onSaved }: ProfessionalPhonePromptProps) => {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (isSnoozed(uid)) return;
    let active = true;
    getNotificationSettings(uid)
      .then((settings) => {
        const hasPhone = (settings?.phone ?? '').replace(/\D/g, '').length >= 10;
        if (active && !(hasPhone && settings?.whatsappEnabled)) setOpen(true);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [uid]);

  const snooze = () => {
    try {
      localStorage.setItem(snoozeKey(uid), today());
    } catch {
      // Sin almacenamiento: solo se cierra por ahora.
    }
    setOpen(false);
  };

  return (
    <Modal isOpen={open} onClose={snooze} title="Tu WhatsApp para los avisos" size="sm">
      <WhatsAppAlertsCard
        uid={uid}
        onSaved={() => {
          setOpen(false);
          onSaved();
        }}
      />
      <button
        type="button"
        onClick={snooze}
        className="mt-3 w-full text-center text-sm text-warm-500 hover:underline dark:text-warm-400"
      >
        Ahora no
      </button>
    </Modal>
  );
};
