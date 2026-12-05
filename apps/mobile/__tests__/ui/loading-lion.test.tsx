import React from 'react';
import { act, render, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo, Animated } from 'react-native';
import { AppText, BusyOverlay, ScreenContainer } from '../../src/components/ui';
import { CollectionScreen } from '../../src/screens/CollectionScreen';

afterEach(() => jest.restoreAllMocks());

it('mobile-002 CA-17 y RN-14: anima el león en nativo y se detiene o reanuda con la preferencia del sistema', async () => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  const listeners = jest.spyOn(AccessibilityInfo, 'addEventListener');
  const timing = jest.spyOn(Animated, 'timing');
  const start = jest.fn();
  const stop = jest.fn();
  const loop = jest.spyOn(Animated, 'loop').mockReturnValue({ start, stop, reset: jest.fn() });

  const view = await render(<BusyOverlay message="Guardando perfil…" />);
  expect(view.getByRole('progressbar', { name: 'Guardando perfil…' })).toBeTruthy();
  expect(view.getByTestId('loading-lion').props.pointerEvents).toBe('none');
  expect(loop).not.toHaveBeenCalled();

  const eventIndex = listeners.mock.calls.findIndex(([event]) => String(event) === 'reduceMotionChanged');
  const setReduced = listeners.mock.calls[eventIndex][1] as unknown as (enabled: boolean) => void;
  const remove = jest.spyOn(listeners.mock.results[eventIndex].value, 'remove');
  await act(() => setReduced(false));
  await waitFor(() => expect(start).toHaveBeenCalledTimes(1));
  expect(timing).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
    toValue: 6,
    useNativeDriver: true,
    isInteraction: false,
  }));

  await act(() => setReduced(true));
  expect(stop).toHaveBeenCalledTimes(1);
  expect(view.getByTestId('loading-lion')).toBeTruthy();
  await act(() => setReduced(false));
  expect(start).toHaveBeenCalledTimes(2);
  await view.unmount();
  expect(stop).toHaveBeenCalledTimes(2);
  expect(remove).toHaveBeenCalledTimes(1);
});

it('mobile-002 CA-17: Inicio y Colección muestran el león durante la actualización y lo quitan al terminar', async () => {
  const onRefresh = jest.fn();
  const screens = (refreshing: boolean) => (
    <>
      <ScreenContainer onRefresh={onRefresh} refreshing={refreshing}>
        <AppText>Noticias actuales</AppText>
      </ScreenContainer>
      <CollectionScreen animals={[]} progress={{ discovered: 0, total: 0 }} onAnimalPress={jest.fn()} onRefresh={onRefresh} refreshing={refreshing} />
    </>
  );
  const view = await render(screens(false));
  expect(view.queryByTestId('loading-lion')).toBeNull();
  await view.rerender(screens(true));
  expect(view.getByRole('progressbar', { name: 'Actualizando noticias y eventos' })).toBeTruthy();
  expect(view.getByRole('progressbar', { name: 'Actualizando colección' })).toBeTruthy();
  expect(view.getAllByTestId('loading-lion')).toHaveLength(2);
  await view.rerender(screens(false));
  expect(view.queryByTestId('loading-lion')).toBeNull();
});
