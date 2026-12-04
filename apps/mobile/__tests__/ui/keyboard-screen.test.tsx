import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { Dimensions, Keyboard, Platform, TextInput, type KeyboardEvent } from 'react-native';
import { AppText, ScreenContainer } from '../../src/components/ui';

declare const __dirname: string;

const fs = jest.requireActual<{
  readFileSync: (file: string, encoding: string) => string;
}>('fs');
const path = jest.requireActual<{ join: (...parts: string[]) => string }>('path');

describe('teclado en formularios', () => {
  it('test-ca-06-keyboard-insets: el contenedor con scroll ajusta el teclado', async () => {
    const view = await render(
      <ScreenContainer>
        <AppText variant="body">Contraseña</AppText>
      </ScreenContainer>,
    );
    const tree = JSON.stringify(view.toJSON());
    expect(tree).toContain('"keyboardShouldPersistTaps":"handled"');
    expect(tree).toContain('"automaticallyAdjustKeyboardInsets":true');
    const source = fs.readFileSync(
      path.join(__dirname, '..', '..', 'src', 'components', 'ui', 'ScreenContainer.tsx'),
      'utf8',
    );
    expect(source).toContain("behavior={Platform.OS === 'ios' ? 'padding' : undefined}");
    expect(source).toContain('keyboardDidShow');
    expect(source).toContain('<KeyboardAvoidingView');
  });

  it('test-ca-06-keyboard-static: sin scroll no envuelve el teclado', async () => {
    const view = await render(
      <ScreenContainer scroll={false}>
        <AppText variant="body">Mapa</AppText>
      </ScreenContainer>,
    );
    const tree = JSON.stringify(view.toJSON());
    expect(tree).not.toContain('RCTScrollView');
    expect(tree).not.toContain('keyboardShouldPersistTaps');
  });

  it('compensa el teclado en Android, comprueba el campo enfocado y retira sus observadores', async () => {
    const originalOS = Platform.OS;
    Object.assign(Platform, { OS: 'android' });
    jest.useFakeTimers();
    const removeDimensions = jest.fn();
    const listeners = new Map<string, { notify: (event: KeyboardEvent) => void; remove: jest.SpyInstance<void, []> }>();
    const display = { width: 400, height: 800, scale: 1, fontScale: 1 };
    let windowHeight = 750;
    let onRotate!: () => void;
    const addKeyboardListener = Keyboard.addListener.bind(Keyboard);
    const addDimensionsListener = Dimensions.addEventListener.bind(Dimensions);
    jest.spyOn(Keyboard, 'addListener').mockImplementation((event, listener) => {
      const subscription = addKeyboardListener(event, listener);
      const remove = jest.spyOn(subscription, 'remove');
      listeners.set(event, { notify: listener, remove });
      return subscription;
    });
    jest.spyOn(Dimensions, 'get').mockImplementation((kind) => kind === 'screen' ? display : { ...display, height: windowHeight });
    jest.spyOn(Dimensions, 'addEventListener').mockImplementation((event, listener) => {
      onRotate = () => listener({ screen: display, window: { ...display, height: windowHeight } });
      const subscription = addDimensionsListener(event, listener);
      const remove = subscription.remove.bind(subscription);
      jest.spyOn(subscription, 'remove').mockImplementation(() => {
        removeDimensions();
        remove();
      });
      return subscription;
    });
    const measureInWindow = jest.fn((callback) => callback(0, 570, 180, 48));
    jest.spyOn(TextInput.State, 'currentlyFocusedInput').mockReturnValue({ measureInWindow } as never);
    try {
      const view = await render(<ScreenContainer><AppText variant="body">Formulario</AppText></ScreenContainer>);
      await act(async () => onRotate());
      await fireEvent.scroll(view.getByText('Formulario'), { nativeEvent: { contentOffset: { y: 40 } } });
      await act(async () => {
        windowHeight = 690;
        listeners.get('keyboardDidShow')?.notify({ endCoordinates: { screenY: 620 } } as KeyboardEvent);
      });
      await act(async () => jest.advanceTimersByTime(80));
      expect(measureInWindow).toHaveBeenCalledTimes(1);
      expect(JSON.stringify(view.toJSON())).toContain('"marginBottom":120');
      await act(async () => onRotate());
      await act(async () => listeners.get('keyboardDidHide')?.notify({} as KeyboardEvent));
      expect(JSON.stringify(view.toJSON())).not.toContain('"marginBottom":120');
      await view.unmount();
      expect(listeners.get('keyboardDidShow')?.remove).toHaveBeenCalledTimes(1);
      expect(listeners.get('keyboardDidHide')?.remove).toHaveBeenCalledTimes(1);
      expect(removeDimensions).toHaveBeenCalledTimes(1);
    } finally {
      Object.assign(Platform, { OS: originalOS });
      jest.useRealTimers();
      jest.restoreAllMocks();
    }
  });

  it('test-ca-06-keyboard-android-resize: Android redimensiona la ventana con el teclado', () => {
    const appJson = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'app.json'), 'utf8')) as {
      expo: { android: { softwareKeyboardLayoutMode?: string; usesCleartextTraffic: boolean } };
    };
    expect(appJson.expo.android.softwareKeyboardLayoutMode).toBe('resize');
    expect(appJson.expo.android.usesCleartextTraffic).toBe(false);
  });
});
