import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useAuth } from '../../context/AuthContext';
import { usePlan } from '../../context/PlanContext';
import { Link } from 'react-router-dom';
import { createDocument, updateDocument } from '../../firebase/firestore';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Alert } from '../ui/Alert';
import type { Client } from '../../types';
import { toast } from 'sonner';

interface ClientFormProps {
  client?: Client | null;
  clientCount?: number;
  onSuccess: () => void;
  onCancel: () => void;
}

interface FormData {
  name: string;
  phone?: string;
}

export const ClientForm = ({ client, clientCount = 0, onSuccess, onCancel }: ClientFormProps) => {
  const { currentUser } = useAuth();
  const { canAddClient, clientLimit } = usePlan();
  const limitReached = !client && !canAddClient(clientCount);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm<FormData>({
    defaultValues: client
      ? {
          name: client.name,
          phone: client.phone ?? ''
        }
      : undefined
  });

  const onSubmit = async (data: FormData) => {
    if (!currentUser) return;
    if (limitReached) return;

    setLoading(true);
    setError('');

    try {
      const clientData = {
        name: data.name.trim(),
        phone: (data.phone ?? '').trim(),
        userId: currentUser.uid
      };

      if (client) {
        // Update existing client
        const { error } = await updateDocument('clients', client.id, clientData);

        if (error) {
          setError(error);
          toast.error('Error al actualizar el usuario');
        } else {
          toast.success('Usuario actualizado exitosamente');
          onSuccess();
        }
      } else {
        // Create new client
        const { error } = await createDocument('clients', clientData);

        if (error) {
          setError(error);
          toast.error('Error al crear el usuario');
        } else {
          toast.success('Usuario creado exitosamente');
          onSuccess();
        }
      }
    } catch (err) {
      setError('Error inesperado. Por favor, intenta nuevamente.');
      toast.error('Error inesperado');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {error && <Alert variant="error">{error}</Alert>}

      {limitReached && (
        <Alert variant="warning">
          Llegaste al límite de {clientLimit} usuarios del plan gratis.{' '}
          <Link to="/plans" className="font-semibold underline">
            Pásate a Premium
          </Link>{' '}
          para registrar más.
        </Alert>
      )}

      <Input
        label="Nombre completo *"
        placeholder="Juan Pérez"
        error={errors.name?.message}
        {...register('name', {
          required: 'El nombre es requerido',
          minLength: {
            value: 3,
            message: 'El nombre debe tener al menos 3 caracteres'
          }
        })}
      />

      <Input
        label="Celular (WhatsApp)"
        type="tel"
        inputMode="tel"
        placeholder="300 123 4567"
        helperText="Con su celular le llegan la confirmación y el recordatorio de sus citas."
        error={errors.phone?.message}
        {...register('phone', {
          validate: (value) =>
            !value?.trim() || value.replace(/\D/g, '').length >= 10 || 'Escribe el celular completo (10 dígitos)'
        })}
      />

      {/* Actions */}
      <div className="flex gap-3 justify-end pt-4">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" loading={loading} disabled={limitReached}>
          {client ? 'Actualizar' : 'Crear'} Usuario
        </Button>
      </div>
    </form>
  );
};
