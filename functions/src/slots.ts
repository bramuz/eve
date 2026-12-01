import { getFirestore } from 'firebase-admin/firestore';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { dateKeyFromDate, dateKeyOf } from './whatsapp';

// Las citas creadas a mano también ocupan su horario en el link de reservas.
// La página pública solo puede leer slotLocks (las citas son privadas), así que cada cita
// manual activa deja un bloqueo con el mismo id que usaría una reserva online en esa hora.

const db = () => getFirestore();
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const lockIdFor = (uid: string, dateKey: string, time: string) => `${uid}_${dateKey}_${time.replace(':', '')}`;

interface LockTarget {
  id: string;
  userId: string;
  dateKey: string;
  time: string;
}

// Solo citas manuales (las online ya crean su bloqueo) que no estén canceladas.
const lockTargetOf = (apt: FirebaseFirestore.DocumentData | undefined): LockTarget | null => {
  if (!apt || apt.source === 'online' || apt.confirmationStatus === 'cancelada') return null;
  if (typeof apt.userId !== 'string' || typeof apt.time !== 'string' || !TIME_RE.test(apt.time)) return null;
  const dateKey = dateKeyOf(apt);
  if (!dateKey) return null;
  return { id: lockIdFor(apt.userId, dateKey, apt.time), userId: apt.userId, dateKey, time: apt.time };
};

const createLock = async (target: LockTarget, appointmentId: string) => {
  const ref = db().doc(`slotLocks/${target.id}`);
  await db().runTransaction(async (tx) => {
    // Si ya hay una reserva online en esa hora, ese bloqueo se respeta.
    if ((await tx.get(ref)).exists) return;
    tx.set(ref, {
      userId: target.userId,
      dateKey: target.dateKey,
      time: target.time,
      appointmentId
    });
  });
};

// Borra el bloqueo solo si lo creó esta misma cita manual.
const removeLock = async (lockId: string, appointmentId: string) => {
  const ref = db().doc(`slotLocks/${lockId}`);
  const snap = await ref.get();
  if (snap.exists && snap.data()?.appointmentId === appointmentId) await ref.delete();
};

export const syncManualAppointmentLock = onDocumentWritten(
  { document: 'appointments/{id}', region: 'us-central1' },
  async (event) => {
    const id = event.params.id;
    const before = lockTargetOf(event.data?.before.data());
    const after = lockTargetOf(event.data?.after.data());
    if (before?.id === after?.id) return;
    if (before) await removeLock(before.id, id);
    if (after) await createLock(after, id);
  }
);

// Para las citas manuales que ya existían antes de este bloqueo: el profesional lo llama al abrir
// la configuración del link y se crean los bloqueos que falten desde hoy en adelante.
export const syncSlotLocks = onCall({ region: 'us-central1' }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Debes iniciar sesión.');

  const today = dateKeyFromDate(new Date());
  const snap = await db().collection('appointments').where('userId', '==', uid).get();
  let created = 0;
  for (const doc of snap.docs) {
    const target = lockTargetOf(doc.data());
    if (!target || target.dateKey < today) continue;
    const ref = db().doc(`slotLocks/${target.id}`);
    if ((await ref.get()).exists) continue;
    await createLock(target, doc.id);
    created += 1;
  }
  return { created };
});
