import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { syncVisitorPush } from '../src/push/syncVisitorPush';
import { clearNotificationPreferences } from '../src/push/notificationPreferences';
import { resetPushRegistrationForTests } from '../src/push/pushRegistration';
import { createMemoryTokenStorage, createSecureTokenStorage } from '../src/services/tokenStorage';

jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getExpoPushTokenAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  setNotificationHandler: jest.fn(),
  AndroidImportance: { DEFAULT: 3 },
}));
jest.mock('../src/services/tokenStorage', () => ({
  ...jest.requireActual('../src/services/tokenStorage'),
  createSecureTokenStorage: jest.fn(),
}));

function restoreEnv(key: string, value: string | undefined) {
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
}

function json(status: number, data: unknown) {
  return {
    status, ok: status >= 200 && status < 300,
    headers: { get: () => null },
    text: async () => JSON.stringify(status < 400 ? { data } : data),
    body: { cancel: async () => undefined },
  } as unknown as Response;
}

const environment = {
  url: process.env.EXPO_PUBLIC_API_URL,
  worker: process.env.JEST_WORKER_ID,
  os: Platform.OS,
};
const tokens = createMemoryTokenStorage();
let request: jest.SpyInstance<ReturnType<typeof fetch>, Parameters<typeof fetch>>;

beforeEach(async () => {
  jest.clearAllMocks();
  clearNotificationPreferences();
  resetPushRegistrationForTests();
  request = jest.spyOn(globalThis, 'fetch');
  process.env.EXPO_PUBLIC_API_URL = ' https://api.ejemplo.invalid ';
  delete process.env.JEST_WORKER_ID;
  Object.assign(Platform, { OS: 'android' });
  jest.spyOn(Platform, 'Version', 'get').mockReturnValue(34);
  await tokens.write({ accessToken: 'acceso', refreshToken: 'renovación' });
  jest.mocked(createSecureTokenStorage).mockReturnValue(tokens);
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({ status: 'undetermined' } as never);
  jest.mocked(Notifications.requestPermissionsAsync).mockResolvedValue({ status: 'granted' } as never);
  jest.mocked(Notifications.getExpoPushTokenAsync).mockResolvedValue({ data: 'ExponentPushToken[test]', type: 'expo' } as never);
});

afterEach(() => {
  restoreEnv('EXPO_PUBLIC_API_URL', environment.url);
  restoreEnv('JEST_WORKER_ID', environment.worker);
  Object.assign(Platform, { OS: environment.os });
  jest.restoreAllMocks();
});

it('registra el dispositivo que tiene avisos activos y renueva el token de cuenta si caducó', async () => {
  request.mockResolvedValueOnce(json(401, { message: 'Sesión vencida' }))
    .mockResolvedValueOnce(json(200, { access_token: 'vigente' }))
    .mockResolvedValueOnce(json(200, { news_and_events: false, memory_status: true }))
    .mockResolvedValueOnce(json(200, { platform: 'android' }));
  await syncVisitorPush();
  expect(await tokens.read()).toEqual({ accessToken: 'vigente', refreshToken: 'renovación' });
  expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  expect(Notifications.setNotificationChannelAsync).toHaveBeenCalledWith('memories', { name: 'Momentos', importance: 3 });
  const [url, init] = request.mock.calls[3];
  expect(url).toBe('https://api.ejemplo.invalid/api/v1/visitor/push-tokens');
  expect(init?.method).toBe('PUT');
  expect(JSON.parse(String(init?.body))).toEqual({ token: 'ExponentPushToken[test]', platform: 'android' });
});

it('no registra un dispositivo con las dos preferencias desactivadas', async () => {
  request.mockResolvedValueOnce(json(200, { news_and_events: false, memory_status: false }));
  await syncVisitorPush();
  expect(request).toHaveBeenCalledTimes(1);
  expect(Notifications.getPermissionsAsync).not.toHaveBeenCalled();
});

it('sale sin red cuando falta configuración y deja reintentar si falla la lectura', async () => {
  delete process.env.EXPO_PUBLIC_API_URL;
  await syncVisitorPush();
  expect(request).not.toHaveBeenCalled();
  process.env.EXPO_PUBLIC_API_URL = 'https://api.ejemplo.invalid';
  request.mockRejectedValueOnce(new Error('sin red')).mockResolvedValueOnce(json(200, { news_and_events: true, memory_status: false }));
  Object.assign(Platform, { OS: 'ios' });
  jest.mocked(Notifications.getPermissionsAsync).mockResolvedValue({ status: 'denied' } as never);
  await syncVisitorPush();
  await syncVisitorPush();
  expect(request).toHaveBeenCalledTimes(2);
  expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  expect(Notifications.getExpoPushTokenAsync).not.toHaveBeenCalled();
});

it('limpia la sesión caducada si la renovación es rechazada', async () => {
  request.mockResolvedValueOnce(json(401, { message: 'Sesión vencida' }))
    .mockResolvedValueOnce(json(401, { message: 'Token revocado' }));
  await syncVisitorPush();
  expect(await tokens.read()).toBeNull();
  expect(Notifications.getPermissionsAsync).not.toHaveBeenCalled();
});
