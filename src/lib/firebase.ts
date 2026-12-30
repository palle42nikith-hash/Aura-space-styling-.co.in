import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  setDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const ADMIN_PRIMARY_EMAIL = 'nikithpalle3@gmail.com';

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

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
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
    },
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'system', 'ping'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore client appears offline.');
      return false;
    }
    return true;
  }
}

export async function signInAdminWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutFirebase(): Promise<void> {
  await firebaseSignOut(auth);
}

/**
 * Persists a sanitized customer order record to Firestore (zero printFileUrl / raw PNG blobs).
 * Respects Firestore's 1MB document limit by keeping only metadata + small preview pointers.
 */
export async function saveSanitizedOrderToFirestore(order: {
  orderId: string;
  awbNumber: string;
  createdAt: string;
  customerName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  paymentMethod: 'upi' | 'card' | 'netbanking' | 'cod';
  paymentReference: string;
  paymentVerified: boolean;
  status: 'Confirmed' | 'In Print Lab' | 'Quality Check' | 'Dispatched' | 'Delivered';
  subtotal: number;
  shippingFee: number;
  codFee: number;
  gstAmount: number;
  total: number;
  items: Array<{
    name: string;
    size: string;
    color: string;
    gsm: number;
    garmentType?: string;
    quantity: number;
    unitPrice: number;
    isCustom?: boolean;
    previewUrl?: string;
  }>;
}): Promise<void> {
  const path = `orders/${order.orderId}`;
  try {
    const safeItems = order.items.map((item) => ({
      name: String(item.name || '').slice(0, 140),
      size: String(item.size || 'L').slice(0, 10),
      color: String(item.color || 'obsidian').slice(0, 30),
      gsm: Number(item.gsm) || 240,
      garmentType: item.garmentType ? String(item.garmentType).slice(0, 20) : 'tee',
      quantity: Math.max(1, Math.floor(Number(item.quantity) || 1)),
      unitPrice: Number(item.unitPrice) || 0,
      isCustom: Boolean(item.isCustom),
      // Only persist compact URL/pointer (never huge base64 blobs exceeding Firestore doc limit)
      previewUrl:
        item.previewUrl && item.previewUrl.length < 40000
          ? item.previewUrl
          : '',
    }));

    const payload = {
      orderId: order.orderId,
      awbNumber: order.awbNumber,
      createdAt: order.createdAt,
      customerName: String(order.customerName || '').slice(0, 100),
      email: String(order.email || '').slice(0, 120),
      phone: String(order.phone || '').slice(0, 24),
      address: String(order.address || '').slice(0, 240),
      city: String(order.city || '').slice(0, 60),
      state: String(order.state || '').slice(0, 60),
      pincode: String(order.pincode || '').slice(0, 12),
      paymentMethod: order.paymentMethod,
      paymentReference: String(order.paymentReference || '').slice(0, 80),
      paymentVerified: Boolean(order.paymentVerified),
      status: order.status,
      subtotal: Number(order.subtotal) || 0,
      shippingFee: Number(order.shippingFee) || 0,
      codFee: Number(order.codFee) || 0,
      gstAmount: Number(order.gstAmount) || 0,
      total: Number(order.total) || 0,
      hasCustomItems: safeItems.some((i) => i.isCustom),
      items: safeItems,
      userId: auth.currentUser?.uid || 'guest',
    };

    await setDoc(doc(db, 'orders', order.orderId), payload);
  } catch (err) {
    // Log softly so checkout isn't blocked if Firestore rules require signed-in admin review
    console.warn(`Firestore order mirror skipped for ${path}:`, err);
  }
}
