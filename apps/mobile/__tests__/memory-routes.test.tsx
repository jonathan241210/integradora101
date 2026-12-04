import React from 'react';
import { AppState, StyleSheet, type AppStateStatus } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import type { VisitorMemoryDto, VisitorMemoryList } from '@arca/api-client';
import MemoriesRoute from '../src/app/(tabs)/memories';
import MemoryFormRoute from '../src/app/(tabs)/memory-form';
import { accountSession } from '../src/session/accountSession';
import { clearMemories, peekMemories, rememberMemories, resetMemoriesForTests } from '../src/memories/memoryStore';
import { OPEN_TEXT } from '../src/memories/memoryCopy';

const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), navigate: jest.fn() };
const mockRepository = { list: jest.fn(), submit: jest.fn(), resubmit: jest.fn() };
let mockFocused: boolean;
let mockAvailable: boolean;
let mockParams: { id?: string | string[] };

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (effect: () => void | (() => void)) => {
    require('react').useEffect(() => mockFocused ? effect() : undefined, [effect, mockFocused]);
  },
}));

jest.mock('../src/repositories/memoryRepository', () => ({
  get memoryRepository() {
    return mockAvailable ? mockRepository : null;
  },
}));

jest.mock('../src/viewmodels/useVisitorProfile', () => ({
  useVisitorProfile: () => ({ profile: { email: 'ana@ejemplo.test' } }),
}));

function memory(id: number, status: VisitorMemoryDto['status'], extra: Partial<VisitorMemoryDto> = {}): VisitorMemoryDto {
  return { id, status, opinion: 'Visita al zoológico', created_at: '2026-11-14T18:00:00Z', reviewed_at: null, resubmitted_count: 0, ...extra };
}

function list(data: VisitorMemoryDto[] = [], meta: Partial<VisitorMemoryList['meta']> = {}): VisitorMemoryList {
  return { data, meta: { can_submit: true, next_submission_at: null, open_request_id: null, ...meta } };
}

beforeEach(() => {
  resetMemoriesForTests();
  jest.clearAllMocks();
  mockFocused = true;
  mockAvailable = true;
  mockParams = {};
  mockRepository.list.mockReset().mockResolvedValue(list());
  mockRepository.resubmit.mockReset();
});

afterEach(() => jest.restoreAllMocks());

it('ofrece una acción compacta para crear y actualiza al regresar o activar la app', async () => {
  let onAppState!: (state: AppStateStatus) => void;
  const remove = jest.fn();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    onAppState = listener;
    return { remove };
  });
  const view = await render(<MemoriesRoute />);
  expect(view.getByText('Aún no hay momentos')).toBeTruthy();
  const create = view.getByRole('button', { name: 'Enviar un momento' });
  expect(StyleSheet.flatten(create.props.style)).toMatchObject({ alignSelf: 'flex-start', minHeight: 48 });
  await fireEvent.press(create);
  expect(mockRouter.push).toHaveBeenCalledWith('/memory-form');

  mockFocused = false;
  await view.rerender(<MemoriesRoute />);
  await act(async () => onAppState('active'));
  expect(mockRepository.list).toHaveBeenCalledTimes(1);
  mockFocused = true;
  await view.rerender(<MemoriesRoute />);
  await act(async () => onAppState('background'));
  expect(mockRepository.list).toHaveBeenCalledTimes(2);
  await act(async () => onAppState('active'));
  expect(mockRepository.list).toHaveBeenCalledTimes(3);
  await fireEvent.press(view.getByRole('button', { name: 'Volver al perfil' }));
  expect(mockRouter.back).toHaveBeenCalled();
  await view.unmount();
  expect(remove).toHaveBeenCalled();
});

it('abre toda la tarjeta de corrección con una sola acción accesible', async () => {
  mockRepository.list.mockResolvedValue(list([
    memory(8, 'rejected', { rejection_reason: 'Cambia el texto', rejected_fields: ['content'] }),
    memory(9, 'in_review', { opinion: 'En familia' }),
  ], { can_submit: false, open_request_id: 8 }));
  const view = await render(<MemoriesRoute />);
  expect(view.queryByRole('button', { name: 'Enviar un momento' })).toBeNull();
  expect(view.getByText('Motivo: Cambia el texto')).toBeTruthy();
  expect(view.getAllByRole('button', { name: /Corregir y reenviar/ })).toHaveLength(1);
  await fireEvent.press(view.getByRole('button', { name: 'Corregir y reenviar Visita al zoológico' }));
  expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/memory-form', params: { id: '8' } });
  await fireEvent.press(view.getByRole('button', { name: 'Ver En familia' }));
  expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/memory-form', params: { id: '9' } });
});

it('conserva la lista más reciente si una lectura anterior termina después de volver a la app', async () => {
  let onAppState!: (status: AppStateStatus) => void;
  let finishOld!: (response: VisitorMemoryList) => void;
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
    onAppState = listener;
    return { remove: jest.fn() };
  });
  mockRepository.list.mockImplementationOnce(() => new Promise((resolve) => { finishOld = resolve; }))
    .mockResolvedValueOnce(list([memory(8, 'accepted', { opinion: 'De hoy' })]));
  const view = await render(<MemoriesRoute />);
  await act(async () => onAppState('active'));
  expect(view.getByText('De hoy')).toBeTruthy();
  await act(async () => finishOld(list([memory(8, 'submitted', { opinion: 'Copia anterior' })])));
  expect(view.getByText('De hoy')).toBeTruthy();
  expect(view.queryByText('Copia anterior')).toBeNull();
});

it('exhibe el error y permite revalidar una ficha consultada directamente', async () => {
  mockParams = { id: '25' };
  mockRepository.list.mockRejectedValue(new Error('offline'));
  const view = await render(<MemoryFormRoute />);
  const retry = await view.findByRole('button', { name: 'Reintentar' });
  expect(mockRepository.list).toHaveBeenCalledTimes(1);
  mockRepository.list.mockResolvedValue(list([memory(25, 'accepted', { created_at: 'sin-fecha', published_until: 'sin-fecha', is_published: true })]));
  await fireEvent.press(retry);
  expect(await view.findByText('Aceptada')).toBeTruthy();
  expect(mockRepository.list).toHaveBeenCalledTimes(2);
  expect(view.queryByText(/Enviada el|Publicada en/)).toBeNull();
});

it('ofrece regresar a la lista si una petición ya no existe', async () => {
  mockParams = { id: '18' };
  const view = await render(<MemoryFormRoute />);
  expect(await view.findByText('No encontramos esa petición.')).toBeTruthy();
  await fireEvent.press(view.getByRole('button', { name: 'Ver mis momentos' }));
  expect(mockRouter.replace).toHaveBeenCalledWith('/memories');
});

it.each([null, 'fecha-inválida', '2026-12-06T20:00:00Z'])('respeta el bloqueo de envío con fecha %s', async (next_submission_at) => {
  const latest = list([], { can_submit: false, next_submission_at });
  rememberMemories(latest);
  mockRepository.list.mockResolvedValue(latest);
  const view = await render(<MemoryFormRoute />);
  expect(view.queryByRole('button', { name: 'Enviar petición' })).toBeNull();
  expect(view.getByText(next_submission_at?.startsWith('2026') ? /Podrás enviar otro momento a partir/ : 'Por ahora no puedes enviar otro momento.')).toBeTruthy();
});

it('distingue el bloqueo por petición abierta de una ficha lista para ver', async () => {
  const meta = { can_submit: false, open_request_id: 25 };
  rememberMemories(list([], meta));
  mockRepository.list.mockResolvedValue(list([], meta));
  const view = await render(<MemoryFormRoute />);
  expect(view.getByText(OPEN_TEXT)).toBeTruthy();
  await act(async () => rememberMemories(list([memory(25, 'in_review')], meta)));
  expect(view.getByText('En proceso')).toBeTruthy();
});

it('carga una corrección desde la API y confirma antes de volver a la lista', async () => {
  mockParams = { id: '7' };
  const rejected = memory(7, 'rejected', { rejected_fields: ['content'], rejection_reason: 'Amplía la descripción' });
  mockRepository.list.mockResolvedValue(list([rejected], { can_submit: false, open_request_id: 7 }));
  mockRepository.resubmit.mockResolvedValue(memory(7, 'submitted'));
  const view = await render(<MemoryFormRoute />);
  expect(await view.findByText('Amplía la descripción')).toBeTruthy();
  await fireEvent.changeText(view.getByLabelText('Opinión (opcional)'), 'Caminamos por el zoológico');
  await fireEvent.press(view.getByRole('checkbox'));
  await fireEvent.press(view.getByRole('button', { name: 'Enviar petición' }));
  await fireEvent.press(view.getByRole('button', { name: 'Cancelar' }));
  expect(mockRepository.resubmit).not.toHaveBeenCalled();
  await fireEvent.press(view.getByRole('button', { name: 'Enviar petición' }));
  await fireEvent.press(view.getByRole('button', { name: 'Sí, enviar' }));
  expect(mockRepository.resubmit).toHaveBeenCalledWith(7, { consent: true, image: null, opinion: 'Caminamos por el zoológico' });
  expect(mockRouter.replace).toHaveBeenCalledWith('/memories');
});

it('no ofrece la lista ni el formulario cuando el servicio está desactivado', async () => {
  mockAvailable = false;
  const view = await render(<MemoriesRoute />);
  expect(view.getByText('Sin conexión')).toBeTruthy();
  await view.rerender(<MemoryFormRoute />);
  expect(view.getByText('Sin conexión')).toBeTruthy();
  expect(mockRepository.list).not.toHaveBeenCalled();
});

it('vacía los momentos al cerrar sesión e ignora una lista tardía de esa cuenta', async () => {
  await accountSession.resetForTests();
  await accountSession.login('correo@ejemplo.com', 'secreta');
  const previous = list([memory(3, 'accepted', { opinion: 'Cuenta anterior' })]);
  rememberMemories(previous);
  let finish!: (value: VisitorMemoryList) => void;
  mockRepository.list.mockReturnValue(new Promise<VisitorMemoryList>((resolve) => { finish = resolve; }));
  const view = await render(<MemoriesRoute />);
  expect(view.getByText('Cuenta anterior')).toBeTruthy();
  await act(async () => { await accountSession.logout(); });
  await act(async () => finish(previous));
  expect(peekMemories()).toBeNull();
  expect(view.queryByText('Cuenta anterior')).toBeNull();
  clearMemories();
});

it('avisa que se debe verificar el correo si la API lo exige en una corrección', async () => {
  mockParams = { id: '7' };
  const saved = list([memory(7, 'rejected', { rejected_fields: ['content'] })], { can_submit: false, open_request_id: 7 });
  rememberMemories(saved);
  mockRepository.list.mockResolvedValue(saved);
  mockRepository.resubmit.mockRejectedValue(Object.assign(new Error('Verifica tu correo.'), { name: 'ApiError', status: 403, code: 'email_not_verified' }));
  const view = await render(<MemoryFormRoute />);
  mockFocused = false;
  await view.rerender(<MemoryFormRoute />);
  mockFocused = true;
  await view.rerender(<MemoryFormRoute />);
  await fireEvent.changeText(view.getByLabelText('Opinión (opcional)'), 'Una descripción nueva');
  await fireEvent.press(view.getByRole('checkbox'));
  await fireEvent.press(view.getByRole('button', { name: 'Enviar petición' }));
  await fireEvent.press(view.getByRole('button', { name: 'Sí, enviar' }));
  await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/verify-email', params: { email: 'ana@ejemplo.test' } }));
});
