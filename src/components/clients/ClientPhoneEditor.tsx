import { useState } from 'react';
import { Pencil, Phone, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { updateDocument } from '../../firebase/firestore';

interface ClientPhoneEditorProps {
  clientId: string;
  phone?: string;
  onSaved: (phone: string) => void;
}

// Celular del cliente en su ficha: para los clientes que se crearon antes de tener el bot de WhatsApp.
export const ClientPhoneEditor = ({ clientId, phone, onSaved }: ClientPhoneEditorProps) => {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(phone ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    const trimmed = value.trim();
    if (trimmed && trimmed.replace(/\D/g, '').length < 10) {
      setError('Escribe el celular completo (10 dígitos).');
      return;
    }
    setSaving(true);
    setError('');
    const { error: saveError } = await updateDocument('clients', clientId, { phone: trimmed });
    setSaving(false);
    if (saveError) {
      setError('No se pudo guardar. Inténtalo de nuevo.');
      return;
    }
    onSaved(trimmed);
    setEditing(false);
    toast.success(trimmed ? 'Celular guardado' : 'Celular eliminado');
  };

  if (editing) {
    return (
      <form
        className="mt-1 flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <input
          autoFocus
          type="tel"
          inputMode="tel"
          placeholder="300 123 4567"
          value={value}
          maxLength={30}
          onChange={(e) => {
            setValue(e.target.value);
            setError('');
          }}
          className="input h-10 w-44 text-base"
        />
        <button
          type="submit"
          disabled={saving}
          className="h-10 rounded-xl bg-primary-600 px-3 text-sm font-semibold text-white disabled:opacity-60"
        >
          {saving ? 'Guardando…' : 'Guardar'}
        </button>
        <button
          type="button"
          onClick={() => {
            setEditing(false);
            setValue(phone ?? '');
            setError('');
          }}
          className="text-sm text-gray-600 hover:underline dark:text-gray-400"
        >
          Cancelar
        </button>
        {error && <p className="w-full text-sm text-red-600 dark:text-red-400">{error}</p>}
      </form>
    );
  }

  if (!phone) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-primary-50 px-2.5 py-1 text-sm font-medium text-primary-700 hover:bg-primary-100 dark:bg-primary-900/30 dark:text-primary-300"
      >
        <Plus className="h-4 w-4" /> Agregar celular
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setEditing(true)}
      className="mt-0.5 inline-flex items-center gap-1.5 text-gray-600 hover:text-primary-600 dark:text-gray-400"
      title="Cambiar celular"
    >
      <Phone className="h-4 w-4" /> {phone} <Pencil className="h-3.5 w-3.5" />
    </button>
  );
};
