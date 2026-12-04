import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';

type EcoNative = {
  has(auth: string): boolean;
  call(auth: string, method: string, arg: string | null, json: string | null): Promise<Record<string, string | null>>;
};

const N = Platform.OS === 'android' ? requireOptionalNativeModule<EcoNative>('Eco') : null;

export const ROTA = 'com.rota.app.eco';
export const NUSHA = 'com.nusha.okuyucu.eco';
export const IZ = 'com.iz.gunluk.eco';
export const SEYIR = 'com.seyir.ekran.eco';

export function hasApp(auth: string): boolean {
  try { return !!N && N.has(auth); } catch { return false; }
}

export async function ecoCall(auth: string, method: string, arg?: string, json?: string): Promise<Record<string, string | null>> {
  if (!N) return { error: 'yalnızca Android' };
  return N.call(auth, method, arg ?? null, json ?? null);
}
