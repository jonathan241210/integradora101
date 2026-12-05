import React from 'react';
import { act, render, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo, Animated } from 'react-native';
import { AppText, BusyOverlay, ScreenContainer } from '../../src/components/ui';
import { CollectionScreen } from '../../src/screens/CollectionScreen';

afterEach(() => jest.restoreAllMocks());

it('mobile-002 CA-18 y RN-14: anima el león en nativo y se detiene o reanuda con la preferencia del sistema', async () => {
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

it('mobile-002 CA-18: Inicio y Colección conservan el indicador nativo al deslizar', async () => {
  const onRefresh = jest.fn();
  const screens = (refreshing: boolean) => (
    <>
      <ScreenContainer onRefresh={onRefresh} refreshing={refreshing}>
        <AppText>Noticias actuales</AppText>
      </ScreenContainer>
      <CollectionScreen animals={[]} progress={{ discovered: 0, total: 0 }} onAnimalPress={jest.fn()} onRefresh={onRefresh} refreshing={refreshing} />
    </>
  );
  const view = await render(screens(true));
  expect(view.queryByTestId('loading-lion')).toBeNull();
  const controls = () => view.container.queryAll(({ type }) => type === 'RCTRefreshControl' || type === 'AndroidSwipeRefreshLayout');
  expect(controls()).toHaveLength(2);
  await view.rerender(screens(false));
  expect(controls()).toHaveLength(2);
  expect(view.queryByTestId('loading-lion')).toBeNull();
});
