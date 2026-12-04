import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import ScanResultRoute from '../../src/app/(tabs)/scan-result';
import { forgetScanResult, rememberScanResult } from '../../src/navigation/presentScanResult';
import { scanQueue, type ScanPresentation } from '../../src/services/scanQueue';

let mockParams: Record<string, string>;
const mockRouter = {
  back: jest.fn(),
  navigate: jest.fn(),
  push: jest.fn(),
  setParams: jest.fn((params: Record<string, string>) => {
    mockParams = { ...mockParams, ...params };
  }),
};

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
}));

beforeEach(() => {
  jest.clearAllMocks();
  forgetScanResult();
  mockParams = { kind: 'pending', title: 'Escaneo guardado', message: 'En espera de conexión.' };
});

afterEach(() => jest.restoreAllMocks());

it('sincroniza el escaneo pendiente y permite abrir la especie confirmada', async () => {
  let finish!: (result: ScanPresentation[]) => void;
  const retry = jest.spyOn(scanQueue, 'retry').mockImplementation(() => new Promise((resolve) => {
    finish = resolve;
  }));
  const view = await render(<ScanResultRoute />);
  await fireEvent.press(view.getByRole('button', { name: 'Reintentar' }));
  expect(view.getByRole('button', { name: /Reintentando/, disabled: true })).toBeTruthy();
  expect(retry).toHaveBeenCalledTimes(1);

  await act(async () => finish([{
    kind: 'discovered',
    title: 'Nuevo animal',
    message: 'Se añadió a tu colección.',
    pointsAwarded: 10,
    unlockedSpecies: [{ id: '55', name: 'Cocodrilo de pantano' }],
    alreadyKnownSpecies: [{ id: '56', name: 'Iguana' }],
  }]));
  await view.rerender(<ScanResultRoute />);
  expect(view.getByText('+10 puntos')).toBeTruthy();
  expect(view.getByText(/Ya estaban en tu colección: Iguana/)).toBeTruthy();
  await fireEvent.press(view.getByRole('button', { name: 'Ver Cocodrilo de pantano' }));
  expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/animal/[id]', params: { id: '55', from: 'scan-result' } });
});

it('informa si falla el reintento o ya no hay escaneos pendientes', async () => {
  jest.spyOn(scanQueue, 'retry').mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([]);
  const view = await render(<ScanResultRoute />);
  await fireEvent.press(view.getByRole('button', { name: 'Reintentar' }));
  expect(view.getByText(/No se pudo sincronizar/)).toBeTruthy();
  await fireEvent.press(view.getByRole('button', { name: 'Reintentar' }));
  expect(view.getByText('No hay escaneos pendientes.')).toBeTruthy();
  expect(mockRouter.setParams).not.toHaveBeenCalled();
});

it('solo ofrece fichas con nombre e identificador válidos', async () => {
  mockParams = {
    kind: 'discovered',
    species: 'Cocodrilo|',
    unlocked: JSON.stringify([null, { name: 12 }, { id: {}, name: 'A' }, { id: ' ', name: 'B' }, { id: '6', name: ' ' }, { id: 2, name: 'Cocodrilo' }]),
    known: '{',
  };
  const view = await render(<ScanResultRoute />);
  expect(view.getAllByRole('button', { name: /^Ver / })).toHaveLength(1);
  await fireEvent.press(view.getByRole('button', { name: 'Ver Cocodrilo' }));
  expect(mockRouter.push).toHaveBeenCalledWith(expect.objectContaining({ params: { id: '2', from: 'scan-result' } }));
  await fireEvent.press(view.getByRole('button', { name: 'Volver' }));
  expect(mockRouter.back).toHaveBeenCalledTimes(1);
});

it('restaura el resultado presentado si faltan parámetros de ruta', async () => {
  mockParams = { unlocked: '{}' };
  rememberScanResult({ kind: 'empty_enclosure', message: 'Sigue explorando.', title: 'No hay ejemplares visibles' });
  const view = await render(<ScanResultRoute />);
  expect(view.getByText('No hay ejemplares visibles')).toBeTruthy();
});
