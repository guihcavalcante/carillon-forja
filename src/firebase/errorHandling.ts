import { auth } from './config';
import firebaseConfig from '../../firebase-applet-config.json';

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

export interface ParsedFirebaseError {
  code: string | null;
  message: string;
  isUnauthorizedDomain: boolean;
  currentHostname: string | null;
  consoleAuthSettingsUrl: string;
}

export const FIREBASE_AUTH_SETTINGS_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`;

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

function getFirebaseErrorCode(error: unknown): string | null {
  if (error && typeof error === 'object' && 'code' in error) {
    const codeVal = (error as { code?: unknown }).code;
    if (typeof codeVal === 'string' && codeVal.length > 0) {
      return codeVal;
    }
  }
  const raw = error instanceof Error ? error.message : String(error);
  const match = raw.match(/\((auth\/[a-z0-9-]+|permission-denied)\)/i);
  return match ? match[1] : null;
}

export function parseFirebaseError(
  error: unknown,
  hostnameOverride?: string
): ParsedFirebaseError {
  const code = getFirebaseErrorCode(error);
  const raw = error instanceof Error ? error.message : String(error);
  const combined = `${code ?? ''} ${raw}`;
  const currentHostname =
    hostnameOverride ??
    (typeof window !== 'undefined' && window.location?.hostname
      ? window.location.hostname
      : null);

  if (combined.includes('unauthorized-domain')) {
    const domainHint = currentHostname ? ` (${currentHostname})` : '';
    return {
      code: code ?? 'auth/unauthorized-domain',
      message: `Este domínio${domainHint} ainda não está autorizado no Firebase Authentication. Adicione-o em Authentication → Settings → Authorized domains para liberar o login com Google.`,
      isUnauthorizedDomain: true,
      currentHostname,
      consoleAuthSettingsUrl: FIREBASE_AUTH_SETTINGS_URL,
    };
  }

  if (combined.includes('Quota exceeded')) {
    return {
      code,
      message: 'Limite diário gratuito do banco de dados atingido. Tente novamente amanhã.',
      isUnauthorizedDomain: false,
      currentHostname,
      consoleAuthSettingsUrl: FIREBASE_AUTH_SETTINGS_URL,
    };
  }

  if (combined.includes('popup-closed-by-user') || combined.includes('cancelled-popup-request')) {
    return {
      code: code ?? 'auth/popup-closed-by-user',
      message: 'Login cancelado antes de concluir. Tente novamente quando quiser.',
      isUnauthorizedDomain: false,
      currentHostname,
      consoleAuthSettingsUrl: FIREBASE_AUTH_SETTINGS_URL,
    };
  }

  if (combined.includes('popup-blocked')) {
    return {
      code: code ?? 'auth/popup-blocked',
      message: 'O navegador bloqueou o pop-up do Google. Permita pop-ups para este site e tente novamente.',
      isUnauthorizedDomain: false,
      currentHostname,
      consoleAuthSettingsUrl: FIREBASE_AUTH_SETTINGS_URL,
    };
  }

  if (combined.includes('operation-not-allowed')) {
    return {
      code: code ?? 'auth/operation-not-allowed',
      message: 'O provedor Google não está ativado no Firebase Authentication deste projeto.',
      isUnauthorizedDomain: false,
      currentHostname,
      consoleAuthSettingsUrl: FIREBASE_AUTH_SETTINGS_URL,
    };
  }

  if (combined.includes('network-request-failed')) {
    return {
      code: code ?? 'auth/network-request-failed',
      message: 'Falha de conexão ao contatar o Google. Verifique sua internet ou bloqueadores de rastreamento.',
      isUnauthorizedDomain: false,
      currentHostname,
      consoleAuthSettingsUrl: FIREBASE_AUTH_SETTINGS_URL,
    };
  }

  if (combined.includes('Missing or insufficient permissions') || combined.includes('permission-denied')) {
    return {
      code: code ?? 'permission-denied',
      message: 'Permissão negada ao gravar no ranking. Verifique se sua conta Google possui e-mail verificado.',
      isUnauthorizedDomain: false,
      currentHostname,
      consoleAuthSettingsUrl: FIREBASE_AUTH_SETTINGS_URL,
    };
  }

  return {
    code,
    message: code
      ? `Não foi possível autenticar agora (${code}). Tente novamente.`
      : 'Não foi possível conectar ao ranking global agora. Tente novamente.',
    isUnauthorizedDomain: false,
    currentHostname,
    consoleAuthSettingsUrl: FIREBASE_AUTH_SETTINGS_URL,
  };
}

export function extractReadableFirebaseError(error: unknown): string {
  return parseFirebaseError(error).message;
}
