import {
  collection,
  doc,
  getDoc,
  getDocs,
  getCountFromServer,
  getAggregateFromServer,
  sum,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  Timestamp
} from 'firebase/firestore';
import type { DocumentData, QueryConstraint, WhereFilterOp } from 'firebase/firestore';
import { db } from './config';
import { errorCode as codeOf, errorMessage as messageOf } from '../utils/errors';

// Generic CRUD operations

// Create a document with timeout
const withTimeout = <T>(promise: Promise<T>, timeoutMs = 10000): Promise<T> => {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error('La operación está tardando demasiado. Verifica tu conexión a internet y las reglas de Firebase.')), timeoutMs)
    )
  ]);
};

export const createDocument = async (
  collectionName: string,
  data: DocumentData
) => {
  try {
    const docRef = await withTimeout(
      addDoc(collection(db, collectionName), {
        ...data,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now()
      })
    );
    return { id: docRef.id, error: null };
  } catch (error) {
    console.error('Error al crear documento:', error);
    const errorMessage = codeOf(error) === 'permission-denied'
      ? 'No tienes permisos. Configura las reglas de Firestore en Firebase Console.'
      : messageOf(error);
    return { id: null, error: errorMessage };
  }
};

// Read a single document
export const getDocument = async (collectionName: string, id: string) => {
  try {
    const docRef = doc(db, collectionName, id);
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
      return {
        data: { id: docSnap.id, ...docSnap.data() },
        error: null
      };
    } else {
      return { data: null, error: 'Document not found' };
    }
  } catch (error) {
    return { data: null, error: messageOf(error) };
  }
};

// Read all documents in a collection
export const getDocuments = async (
  collectionName: string,
  constraints: QueryConstraint[] = []
) => {
  try {
    const q = query(collection(db, collectionName), ...constraints);
    const querySnapshot = await getDocs(q);

    const documents = querySnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data()
    }));

    return { data: documents, error: null };
  } catch (error) {
    return { data: [], error: messageOf(error) };
  }
};

// Count documents on the server without downloading them
export const countDocuments = async (
  collectionName: string,
  constraints: QueryConstraint[] = []
) => {
  try {
    const q = query(collection(db, collectionName), ...constraints);
    const snapshot = await getCountFromServer(q);
    return { count: snapshot.data().count, error: null };
  } catch (error) {
    return { count: 0, error: messageOf(error) };
  }
};

// Sum a numeric field on the server without downloading the documents
export const sumDocuments = async (
  collectionName: string,
  field: string,
  constraints: QueryConstraint[] = []
) => {
  try {
    const q = query(collection(db, collectionName), ...constraints);
    const snapshot = await getAggregateFromServer(q, { total: sum(field) });
    return { total: snapshot.data().total ?? 0, error: null };
  } catch (error) {
    return { total: 0, error: messageOf(error) };
  }
};

// Update a document
export const updateDocument = async (
  collectionName: string,
  id: string,
  data: Partial<DocumentData>
) => {
  try {
    const docRef = doc(db, collectionName, id);
    await withTimeout(
      updateDoc(docRef, {
        ...data,
        updatedAt: Timestamp.now()
      })
    );
    return { error: null };
  } catch (error) {
    console.error('Error al actualizar documento:', error);
    const errorMessage = codeOf(error) === 'permission-denied'
      ? 'No tienes permisos. Configura las reglas de Firestore en Firebase Console.'
      : messageOf(error);
    return { error: errorMessage };
  }
};

// Delete a document
export const deleteDocument = async (collectionName: string, id: string) => {
  try {
    const docRef = doc(db, collectionName, id);
    await deleteDoc(docRef);
    return { error: null };
  } catch (error) {
    return { error: messageOf(error) };
  }
};

// Query documents with filters
export const queryDocuments = async (
  collectionName: string,
  filters: { field: string; operator: WhereFilterOp; value: unknown }[],
  orderByField?: string,
  orderDirection: 'asc' | 'desc' = 'desc'
) => {
  try {
    const constraints: QueryConstraint[] = filters.map((filter) =>
      where(filter.field, filter.operator, filter.value)
    );

    if (orderByField) {
      constraints.push(orderBy(orderByField, orderDirection));
    }

    const q = query(collection(db, collectionName), ...constraints);
    const querySnapshot = await getDocs(q);

    const documents = querySnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data()
    }));

    return { data: documents, error: null };
  } catch (error) {
    return { data: [], error: messageOf(error) };
  }
};

// Export Firestore helpers
export { Timestamp, where, orderBy };
