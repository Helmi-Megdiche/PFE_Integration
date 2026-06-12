import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'authToken';
const USER_ID_KEY = 'userId';

export const saveToken = async (token: string) => {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
};

export const getToken = async (): Promise<string | null> => {
  return await SecureStore.getItemAsync(TOKEN_KEY);
};

export const deleteToken = async () => {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
  await SecureStore.deleteItemAsync(USER_ID_KEY);
};

export const saveUserId = async (userId: string) => {
  await SecureStore.setItemAsync(USER_ID_KEY, userId);
};

export const getUserId = async (): Promise<string | null> => {
  return await SecureStore.getItemAsync(USER_ID_KEY);
};

export const deleteUserId = async () => {
  await SecureStore.deleteItemAsync(USER_ID_KEY);
};