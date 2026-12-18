import { initializeApp } from 'firebase/app';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type {
  Category,
  CategoryInput,
  Expense,
  ExpenseInput,
  QuickItem,
  QuickItemInput,
} from './types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: null,
      email: null,
      emailVerified: null,
      isAnonymous: null,
      tenantId: null,
      providerInfo: [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Falha de conexão com o Firebase Firestore: cliente offline.');
      return false;
    }
    return true;
  }
}

export const DEFAULT_CATEGORIES: { id: string; name: string; color: string }[] = [
  { id: 'cat_transporte', name: 'Transporte', color: '#0284C7' },
  { id: 'cat_lazer', name: 'Lazer', color: '#D97706' },
  { id: 'cat_comida', name: 'Comida', color: '#0F766E' },
  { id: 'cat_bebidas', name: 'Bebidas', color: '#7C3AED' },
  { id: 'cat_mercado', name: 'Mercado', color: '#16A34A' },
  { id: 'cat_compras_pessoais', name: 'Compras pessoais', color: '#E11D48' },
  { id: 'cat_outros', name: 'Outros', color: '#475569' },
];

export const CATEGORY_COLOR_PALETTE = [
  '#0F766E',
  '#0284C7',
  '#16A34A',
  '#D97706',
  '#E11D48',
  '#7C3AED',
  '#EA580C',
  '#0891B2',
  '#4F46E5',
  '#475569',
];

function generateDocumentId(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${randomPart}`;
}

function timestampToMs(ts: unknown): number {
  if (ts instanceof Timestamp) return ts.toMillis();
  return Date.now();
}

function clampString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

function normalizeColor(color: string): string {
  return /^#[0-9A-Fa-f]{6}$/.test(color) ? color.toUpperCase() : '#0F766E';
}

/**
 * Cria as 7 categorias iniciais uma única vez usando o documento sentinela meta/seed.
 */
export async function ensureInitialCategories(): Promise<void> {
  const metaRef = doc(db, 'meta', 'seed');
  try {
    const metaSnap = await getDoc(metaRef);
    if (metaSnap.exists()) return;

    const batch = writeBatch(db);
    for (const cat of DEFAULT_CATEGORIES) {
      const catRef = doc(db, 'categories', cat.id);
      batch.set(catRef, {
        name: cat.name,
        color: cat.color,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(metaRef, {
      seeded: true,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'meta/seed');
  }
}

export function subscribeExpenses(
  onData: (expenses: Expense[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const path = 'expenses';
  const q = query(collection(db, path), orderBy('date', 'desc'), limit(1000));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Expense[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          description: String(data.description || ''),
          amountCents: Number(data.amountCents || 0),
          categoryId: String(data.categoryId || ''),
          category: String(data.category || 'Outros'),
          date: String(data.date || ''),
          notes: String(data.notes || ''),
          createdAtMs: timestampToMs(data.createdAt),
          updatedAtMs: timestampToMs(data.updatedAt),
        };
      });
      list.sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.createdAtMs - a.createdAtMs;
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeCategories(
  onData: (categories: Category[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const path = 'categories';
  const q = query(collection(db, path), orderBy('name', 'asc'), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Category[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name || ''),
          color: String(data.color || '#475569'),
          createdAtMs: timestampToMs(data.createdAt),
          updatedAtMs: timestampToMs(data.updatedAt),
        };
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeItems(
  onData: (items: QuickItem[]) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const path = 'items';
  const q = query(collection(db, path), orderBy('name', 'asc'), limit(200));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: QuickItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name || ''),
          categoryId: String(data.categoryId || ''),
          category: String(data.category || 'Outros'),
          defaultAmountCents: Number(data.defaultAmountCents || 0),
          createdAtMs: timestampToMs(data.createdAt),
          updatedAtMs: timestampToMs(data.updatedAt),
        };
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function createExpense(input: ExpenseInput): Promise<string> {
  const id = generateDocumentId('exp');
  const path = `expenses/${id}`;
  const description = clampString(input.description, 120);
  const category = clampString(input.category, 60);
  const categoryId = clampString(input.categoryId, 128);
  const notes = clampString(input.notes, 300);
  const amountCents = Math.min(100000000, Math.max(1, Math.round(input.amountCents)));

  if (!description || !category || !categoryId || !/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    throw new Error('Dados inválidos para salvar o gasto.');
  }

  try {
    await setDoc(doc(db, 'expenses', id), {
      description,
      amountCents,
      categoryId,
      category,
      date: input.date,
      notes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateExpense(id: string, input: ExpenseInput): Promise<void> {
  const path = `expenses/${id}`;
  const description = clampString(input.description, 120);
  const category = clampString(input.category, 60);
  const categoryId = clampString(input.categoryId, 128);
  const notes = clampString(input.notes, 300);
  const amountCents = Math.min(100000000, Math.max(1, Math.round(input.amountCents)));

  if (!description || !category || !categoryId || !/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    throw new Error('Dados inválidos para atualizar o gasto.');
  }

  try {
    await updateDoc(doc(db, 'expenses', id), {
      description,
      amountCents,
      categoryId,
      category,
      date: input.date,
      notes,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteExpense(id: string): Promise<void> {
  const path = `expenses/${id}`;
  try {
    await deleteDoc(doc(db, 'expenses', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createCategory(input: CategoryInput): Promise<string> {
  const id = generateDocumentId('cat');
  const path = `categories/${id}`;
  const name = clampString(input.name, 60);
  const color = normalizeColor(input.color);

  if (!name) throw new Error('Informe o nome da categoria.');

  try {
    await setDoc(doc(db, 'categories', id), {
      name,
      color,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCategory(id: string, input: CategoryInput): Promise<void> {
  const path = `categories/${id}`;
  const name = clampString(input.name, 60);
  const color = normalizeColor(input.color);

  if (!name) throw new Error('Informe o nome da categoria.');

  try {
    await updateDoc(doc(db, 'categories', id), {
      name,
      color,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCategory(id: string): Promise<void> {
  const path = `categories/${id}`;
  try {
    await deleteDoc(doc(db, 'categories', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createQuickItem(input: QuickItemInput): Promise<string> {
  const id = generateDocumentId('item');
  const path = `items/${id}`;
  const name = clampString(input.name, 120);
  const categoryId = clampString(input.categoryId, 128);
  const category = clampString(input.category, 60);
  const defaultAmountCents = Math.min(100000000, Math.max(0, Math.round(input.defaultAmountCents)));

  if (!name || !categoryId || !category) {
    throw new Error('Preencha nome e categoria do item.');
  }

  try {
    await setDoc(doc(db, 'items', id), {
      name,
      categoryId,
      category,
      defaultAmountCents,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateQuickItem(id: string, input: QuickItemInput): Promise<void> {
  const path = `items/${id}`;
  const name = clampString(input.name, 120);
  const categoryId = clampString(input.categoryId, 128);
  const category = clampString(input.category, 60);
  const defaultAmountCents = Math.min(100000000, Math.max(0, Math.round(input.defaultAmountCents)));

  if (!name || !categoryId || !category) {
    throw new Error('Preencha nome e categoria do item.');
  }

  try {
    await updateDoc(doc(db, 'items', id), {
      name,
      categoryId,
      category,
      defaultAmountCents,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteQuickItem(id: string): Promise<void> {
  const path = `items/${id}`;
  try {
    await deleteDoc(doc(db, 'items', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
