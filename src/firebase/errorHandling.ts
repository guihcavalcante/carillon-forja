import { auth } from './config';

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
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function extractReadableFirebaseError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('Quota exceeded')) {
    return 'Limite diário gratuito do banco de dados atingido. Tente novamente amanhã.';
  }
  if (raw.includes('popup-closed-by-user')) {
    return 'Login cancelado antes de concluir.';
  }
  if (raw.includes('popup-blocked')) {
    return 'Pop-up bloqueado pelo navegador. Permita pop-ups para entrar com Google.';
  }
  if (raw.includes('unauthorized-domain')) {
    return 'Domínio não autorizado no Firebase Auth. Adicione seu domínio do GitHub Pages (ex.: seu-usuario.github.io) em Authentication → Settings → Authorized domains no Firebase Console.';
  }
  if (raw.includes('Missing or insufficient permissions') || raw.includes('permission-denied')) {
    return 'Permissão negada ao gravar no ranking. Verifique se sua conta Google está verificada.';
  }
  return 'Não foi possível conectar ao ranking global agora. Tente novamente.';
}
