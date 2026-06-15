import axios from 'axios';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { debugLog, isExpectedPfeEmptyResponse } from './debugLog';

const PFE_HOST = process.env.EXPO_PUBLIC_PFE_HOST || '10.184.65.181';
const PFE_PORT = process.env.EXPO_PUBLIC_PFE_PORT || '3000';

function resolvePfeHost(): string {
  const isAndroidEmulator =
    Platform.OS === 'android' &&
    Constants.platform?.android?.isEmulator === true;

  if (isAndroidEmulator) {
    return '10.0.2.2';
  }

  return PFE_HOST;
}

export const PFE_API = `http://${resolvePfeHost()}:${PFE_PORT}`;

if (__DEV__) {
  console.log('[PFE API] baseURL =', `${PFE_API}/api`);
}

const PFE_TOKEN_KEY = 'pfeToken';

export const savePfeToken = async (token: string): Promise<void> => {
  await SecureStore.setItemAsync(PFE_TOKEN_KEY, token);
};

export const getPfeToken = async (): Promise<string | null> => {
  return SecureStore.getItemAsync(PFE_TOKEN_KEY);
};

export const clearPfeToken = async (): Promise<void> => {
  await SecureStore.deleteItemAsync(PFE_TOKEN_KEY);
};

const pfeAxios = axios.create({
  baseURL: `${PFE_API}/api`,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

pfeAxios.interceptors.request.use(async (config) => {
  config.metadata = { ...(config.metadata ?? {}), startedAt: Date.now() };
  const token = await getPfeToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  debugLog.pfe('request', {
    method: config.method?.toUpperCase(),
    url: `${config.baseURL ?? ''}${config.url ?? ''}`,
    hasToken: !!token,
  });
  return config;
});

pfeAxios.interceptors.response.use(
  (response) => {
    const startedAt = response.config.metadata?.startedAt as number | undefined;
    debugLog.pfe('response ok', {
      method: response.config.method?.toUpperCase(),
      url: response.config.url,
      status: response.status,
      ms: startedAt ? Date.now() - startedAt : undefined,
    });
    return response;
  },
  async (error) => {
    const startedAt = error?.config?.metadata?.startedAt as number | undefined;
    if (error.response?.status === 401) {
      await clearPfeToken();
    }

    const requestUrl = `${error?.config?.baseURL ?? ''}${error?.config?.url ?? ''}`;
    const logPayload = {
      method: error?.config?.method?.toUpperCase(),
      url: requestUrl,
      status: error?.response?.status,
      ms: startedAt ? Date.now() - startedAt : undefined,
      message: error?.message,
      details: error?.response?.data,
    };

    if (
      isExpectedPfeEmptyResponse(
        error.response?.status,
        error?.config?.url,
        error?.response?.data,
      )
    ) {
      debugLog.pfe('no data yet (expected)', logPayload);
    } else {
      debugLog.pfeError('request failed', logPayload);
    }

    return Promise.reject(error);
  },
);

export default pfeAxios;
