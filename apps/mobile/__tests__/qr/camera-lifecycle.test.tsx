import React from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { act, fireEvent, render, within } from '@testing-library/react-native';
import ScanRoute from '../../src/app/(tabs)/scan';
import DiscoverRoute from '../../src/app/discover';
import { accountSession } from '../../src/session/accountSession';

let mockFocused = true;

jest.mock('../../src/hooks/useScreenFocusEffect', () => ({
  useScreenFocusEffect: (effect: () => void | (() => void)) => {
    require('react').useEffect(() => mockFocused ? effect() : undefined, [effect, mockFocused]);
  },
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
}));

describe('mobile-019 CA-10: ciclo de vida de la cámara', () => {
  beforeEach(async () => {
    mockFocused = true;
    await accountSession.resetForTests();
    await accountSession.login('correo@ejemplo.com', 'secreta');
  });

  it.each([['la pestaña Escanear', ScanRoute], ['la ficha bloqueada', DiscoverRoute]] as const)(
    'desmonta la cámara al salir y la recupera desde %s', async (_label, Route) => {
      let onAppState: (status: AppStateStatus) => void = () => undefined;
      const subscription = jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
        onAppState = listener;
        return { remove: jest.fn() };
      });
      try {
        const view = await render(<Route />);
        expect(view.getByTestId('camera-view')).toBeTruthy();
        await act(() => onAppState('background'));
        expect(view.queryByTestId('camera-view')).toBeNull();
        await act(() => onAppState('active'));
        expect(view.getByTestId('camera-view')).toBeTruthy();
        mockFocused = false;
        await view.rerender(<Route />);
        expect(view.queryByTestId('camera-view')).toBeNull();
        mockFocused = true;
        await view.rerender(<Route />);
        expect(view.getByTestId('camera-view')).toBeTruthy();

        await act(() => view.getByTestId('camera-view').props.onMountError({ message: 'Camera error' }));
        expect(view.getByText('No se pudo abrir la cámara.')).toBeTruthy();
        await fireEvent.press(view.getByRole('button', { name: 'Reintentar cámara' }));
        await act(() => view.getByTestId('camera-view').props.onCameraReady());
        expect(view.getByRole('button', { name: 'Reiniciar cámara' })).toBeTruthy();
        await fireEvent.press(view.getByRole('button', { name: 'Escribir el código' }));
        expect(view.queryByTestId('camera-view')).toBeNull();
        expect(within(view.getByLabelText('Entrada manual de código')).getByLabelText('Código del recinto')).toBeTruthy();
        await fireEvent.press(view.getByRole('button', { name: 'Usar la cámara' }));
        expect(view.getByTestId('camera-view')).toBeTruthy();
      } finally {
        subscription.mockRestore();
      }
    },
  );

  it('ofrece un reintento si el SDK no confirma que la vista previa arrancó', async () => {
    jest.useFakeTimers();
    try {
      const view = await render(<ScanRoute />);
      expect(view.getByText('Iniciando cámara…')).toBeTruthy();
      expect(view.getByTestId('loading-lion')).toBeTruthy();
      await act(() => jest.advanceTimersByTime(6_000));
      expect(view.queryByTestId('camera-view')).toBeNull();
      expect(view.queryByTestId('loading-lion')).toBeNull();
      expect(view.getByRole('button', { name: 'Reintentar cámara' })).toBeTruthy();
    } finally {
      jest.useRealTimers();
    }
  });
});
