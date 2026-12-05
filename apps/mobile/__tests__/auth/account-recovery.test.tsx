import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { Platform } from 'react-native';
import RegisterRoute from '../../src/app/(auth)/register';
import VerifyEmailRoute from '../../src/app/(auth)/verify-email';
import ForgotPasswordRoute from '../../src/app/(auth)/forgot-password';
import ResetPasswordRoute from '../../src/app/(auth)/reset-password';
import AccountSettingsRoute from '../../src/app/(tabs)/account-settings';
import ChangePasswordRoute from '../../src/app/(tabs)/change-password';
import DeleteAccountRoute from '../../src/app/(tabs)/delete-account';
import { authRepository } from '../../src/repositories/mockAuthRepository';
import type { AuthFailure } from '../../src/repositories/authRepository';
import { accountSession } from '../../src/session/accountSession';
import { tokenStorage } from '../../src/services/tokenStorage';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockParams: { email?: string } = {};

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: mockBack }),
  useLocalSearchParams: () => mockParams,
}));

type PressableNode = {
  props: { onPress?: () => void };
  parent: unknown;
  unstable_fiber?: {
    memoizedProps: { onPress?: () => void } | null;
    return: PressableNode['unstable_fiber'] | null;
    type: unknown;
  } | null;
};

function pressHandler(button: PressableNode) {
  if (typeof button.props.onPress === 'function') return button.props.onPress;
  let fiber = button.unstable_fiber;
  while (fiber) {
    if (typeof fiber.memoizedProps?.onPress === 'function') return fiber.memoizedProps.onPress;
    const parent = fiber.return;
    if (parent == null || typeof parent.type === 'string') break;
    fiber = parent;
  }
  throw new Error('No hay onPress');
}

async function fillRegistration(view: Awaited<ReturnType<typeof render>>) {
  await fireEvent.changeText(view.getByLabelText('Nombre'), 'Ana');
  await fireEvent.changeText(view.getByLabelText('Apodo'), 'Anita');
  await fireEvent.changeText(view.getByLabelText('Correo electrónico'), 'ana.nueva@correo.com');
  await fireEvent.press(view.getByRole('button', { name: 'Siguiente' }));
  await fireEvent.changeText(view.getByLabelText('Contraseña'), 'secreta1');
  await fireEvent.changeText(view.getByLabelText('Confirmar contraseña'), 'secreta1');
  await fireEvent.press(view.getByRole('checkbox', { name: 'Soy mayor de 18 años' }));
  await fireEvent.press(view.getByRole('checkbox', { name: 'Acepto el aviso de privacidad' }));
  await fireEvent.press(view.getByRole('button', { name: 'Siguiente' }));
  await fireEvent.press(view.getByRole('button', { name: 'Avatar Jaguar' }));
}

describe('Cuenta visitante, corte 2', () => {
  beforeEach(async () => {
    mockPush.mockClear();
    mockReplace.mockClear();
    mockBack.mockClear();
    delete mockParams.email;
    await accountSession.resetForTests();
  });

  it.each([['android', 'username-new'], ['ios', 'username']] as const)(
    'mobile-004 CA-03: identifica el correo de una cuenta nueva en %s',
    async (platform, expected) => {
      const os = jest.replaceProperty(Platform, 'OS', platform);
      try {
        const view = await render(<RegisterRoute />);
        expect(view.getByLabelText('Correo electrónico').props.autoComplete).toBe(expected);
        await view.unmount();
      } finally {
        os.restore();
      }
    },
  );

  it('mobile-019 CA-01 y mobile-004 CA-03, CA-04, CA-07 y CA-09: valida los datos y la contraseña antes del avatar y vuelve al campo rechazado', async () => {
    const register = await render(<RegisterRoute />);
    expect(register.getByLabelText('Correo electrónico').props.autoComplete).toMatch(/^username(?:-new)?$/);
    const next = () => fireEvent.press(register.getByRole('button', { name: 'Siguiente' }));
    await fireEvent.changeText(register.getByLabelText('Nombre'), 'Ana');
    await fireEvent.changeText(register.getByLabelText('Apodo'), 'a'.repeat(101));
    await fireEvent.changeText(register.getByLabelText('Correo electrónico'), 'ana@ejemplo.com');
    await next();
    expect(register.getByText('Escribe un apodo de hasta 100 caracteres.')).toBeTruthy();
    await fireEvent.changeText(register.getByLabelText('Apodo'), 'Anita');
    await next();
    expect(register.getByLabelText('Contraseña').props.autoComplete).toBe('new-password');
    expect(register.getByLabelText('Confirmar contraseña').props.autoComplete).toBe('new-password');
    expect(register.getByText(/8 caracteres, con una letra y un número/)).toBeTruthy();
    await fireEvent.changeText(register.getByLabelText('Contraseña'), 'sololetras');
    await fireEvent.changeText(register.getByLabelText('Confirmar contraseña'), 'sololetras');
    await next();
    expect(register.getByText('Tu acceso')).toBeTruthy();
    expect(register.getByText(/8 caracteres, con una letra y un número/)).toBeTruthy();
    expect(register.queryByRole('button', { name: 'Avatar Jaguar' })).toBeNull();
    await fireEvent.changeText(register.getByLabelText('Contraseña'), 'válida123');
    await fireEvent.changeText(register.getByLabelText('Confirmar contraseña'), 'válida123');
    await fireEvent.press(register.getByRole('checkbox', { name: 'Soy mayor de 18 años' }));
    await fireEvent.press(register.getByRole('checkbox', { name: 'Acepto el aviso de privacidad' }));
    await next();
    await fireEvent.press(register.getByRole('button', { name: 'Avatar Jaguar' }));
    const submit = jest.spyOn(accountSession, 'register').mockResolvedValueOnce({
      ok: false, status: 422, message: 'Error de validación.', fieldErrors: { password: 'Por seguridad, prueba con una contraseña diferente.' },
    });
    try {
      await fireEvent.press(register.getByRole('button', { name: 'Crear cuenta' }));
      expect(await register.findByText('Por seguridad, prueba con una contraseña diferente.')).toBeTruthy();
      expect(register.getByLabelText('Contraseña').props.value).toBe('válida123');
      expect(mockReplace).not.toHaveBeenCalled();
    } finally {
      submit.mockRestore();
    }
  });

  it('test-ca-02-register-form: campos, casillas, avatar y enlace al aviso', async () => {
    const register = await render(<RegisterRoute />);
    expect(register.getByLabelText('Nombre')).toBeTruthy();
    expect(register.getByLabelText('Apodo')).toBeTruthy();
    expect(register.getByLabelText('Correo electrónico')).toBeTruthy();
    expect(register.queryByLabelText('Contraseña')).toBeNull();
    await fireEvent.changeText(register.getByLabelText('Nombre'), 'Ana');
    await fireEvent.changeText(register.getByLabelText('Apodo'), 'Anita');
    await fireEvent.changeText(register.getByLabelText('Correo electrónico'), 'ana.nueva@correo.com');
    await fireEvent.press(register.getByRole('button', { name: 'Siguiente' }));
    expect(register.getByLabelText('Contraseña')).toBeTruthy();
    expect(register.getByLabelText('Confirmar contraseña')).toBeTruthy();
    expect(register.getByRole('checkbox', { name: 'Soy mayor de 18 años' })).toBeTruthy();
    expect(register.getByRole('checkbox', { name: 'Acepto el aviso de privacidad' })).toBeTruthy();
    await fireEvent.press(register.getByRole('button', { name: 'Leer aviso de privacidad' }));
    expect(mockPush).toHaveBeenCalledWith('/privacy-notice');
    await fireEvent.changeText(register.getByLabelText('Contraseña'), 'secreta1');
    await fireEvent.changeText(register.getByLabelText('Confirmar contraseña'), 'secreta1');
    await fireEvent.press(register.getByRole('checkbox', { name: 'Soy mayor de 18 años' }));
    await fireEvent.press(register.getByRole('checkbox', { name: 'Acepto el aviso de privacidad' }));
    await fireEvent.press(register.getByRole('button', { name: 'Siguiente' }));
    expect(register.getByRole('button', { name: 'Avatar Jaguar' })).toBeTruthy();
    await fireEvent.press(register.getByRole('button', { name: 'Avatar Jaguar' }));
    await fireEvent.press(register.getByRole('button', { name: 'Crear cuenta' }));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/verify-email',
      params: { email: 'ana.nueva@correo.com' },
    }));
  });

  it('test-ca-03-verify-email-flow: tras el alta se verifica y el reenvío respeta la espera', async () => {
    mockParams.email = 'ana.nueva@correo.com';
    await accountSession.register({
      email: 'ana.nueva@correo.com',
      firstName: 'Ana',
      nickname: 'Anita',
      password: 'secreta1',
      avatarCode: 'jaguar',
      isAdult: true,
      privacyNoticeVersion: '2026-10',
    });
    const issuedCode = authRepository.issuedCode('ana.nueva@correo.com');
    const verify = await render(<VerifyEmailRoute />);
    expect(verify.getByText(/ana.nueva@correo.com/)).toBeTruthy();
    expect(verify.getByText('Reenviar')).toBeTruthy();
    expect(verify.queryByText('Reenviar código')).toBeNull();
    authRepository.limitResend = true;
    await fireEvent.press(verify.getByRole('button', { name: 'Reenviar código' }));
    expect(await verify.findByText('Espera 30 segundos e inténtalo de nuevo.')).toBeTruthy();
    expect(verify.getByRole('button', { name: 'Espera 30 segundos' })).toBeTruthy();
    await fireEvent.changeText(verify.getByLabelText('Código'), issuedCode ?? '');
    await fireEvent.press(verify.getByRole('button', { name: 'Confirmar código' }));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/'));
  }, 15000);

  it('test-ca-04-auth-errors: registro y verificación muestran errores en español', async () => {
    const register = await render(<RegisterRoute />);
    await fillRegistration(register);
    await fireEvent.press(register.getByRole('button', { name: 'Anterior' }));
    await fireEvent.press(register.getByRole('button', { name: 'Anterior' }));
    await fireEvent.changeText(register.getByLabelText('Correo electrónico'), 'correo@ejemplo.com');
    await fireEvent.press(register.getByRole('button', { name: 'Siguiente' }));
    await fireEvent.press(register.getByRole('button', { name: 'Siguiente' }));
    await fireEvent.press(register.getByRole('button', { name: 'Crear cuenta' }));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/verify-email',
      params: { email: 'correo@ejemplo.com' },
    }));
    expect(register.queryByText('Ese correo ya está registrado.')).toBeNull();

    mockParams.email = 'sin-verificar@ejemplo.com';
    const verify = await render(<VerifyEmailRoute />);
    await fireEvent.changeText(verify.getByLabelText('Código'), '000000');
    await fireEvent.press(verify.getByRole('button', { name: 'Confirmar código' }));
    expect(await verify.findByText('El código no es válido.')).toBeTruthy();
  });

  it('test-ca-03-registered-email-after-code: la leyenda sale solo después del código', async () => {
    const register = await render(<RegisterRoute />);
    await fillRegistration(register);
    await fireEvent.press(register.getByRole('button', { name: 'Anterior' }));
    await fireEvent.press(register.getByRole('button', { name: 'Anterior' }));
    await fireEvent.changeText(register.getByLabelText('Correo electrónico'), 'correo@ejemplo.com');
    await fireEvent.press(register.getByRole('button', { name: 'Siguiente' }));
    await fireEvent.press(register.getByRole('button', { name: 'Siguiente' }));
    await fireEvent.press(register.getByRole('button', { name: 'Crear cuenta' }));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/verify-email',
      params: { email: 'correo@ejemplo.com' },
    }));
    expect(register.queryByText('Ese correo ya está registrado.')).toBeNull();

    mockParams.email = 'correo@ejemplo.com';
    const verify = await render(<VerifyEmailRoute />);
    expect(verify.queryByText('Ese correo ya está registrado.')).toBeNull();
    await fireEvent.changeText(verify.getByLabelText('Código'), authRepository.issuedCode('correo@ejemplo.com') ?? '');
    await fireEvent.press(verify.getByRole('button', { name: 'Confirmar código' }));
    expect(await verify.findByText('Ese correo ya está registrado.')).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalledWith('/');
    await fireEvent.press(verify.getByRole('button', { name: 'Ir a iniciar sesión' }));
    expect(mockReplace).toHaveBeenCalledWith('/login');

    const kept = await accountSession.login('correo@ejemplo.com', 'secreta');
    expect(kept.ok).toBe(true);
    await accountSession.logout();
    const replaced = await accountSession.login('correo@ejemplo.com', 'secreta1');
    expect(replaced.ok).toBe(false);
  });

  it('test-ca-07-password-recovery-flow, mobile-019 CA-07: abre el código tras el envío y vuelve al login', async () => {
    const forgot = await render(<ForgotPasswordRoute />);
    await fireEvent.changeText(forgot.getByLabelText('Correo electrónico'), 'correo@ejemplo.com');
    await fireEvent.press(forgot.getByRole('button', { name: 'Enviar código' }));
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/reset-password', params: { email: 'correo@ejemplo.com' } });

    mockParams.email = 'correo@ejemplo.com';
    const reset = await render(<ResetPasswordRoute />);
    expect(reset.queryByText(/123456/)).toBeNull();
    await fireEvent.changeText(reset.getByLabelText('Código'), authRepository.issuedCode('correo@ejemplo.com', 'recovery') ?? '');
    await fireEvent.changeText(reset.getByLabelText('Nueva contraseña'), 'sololetras');
    await fireEvent.changeText(reset.getByLabelText('Confirmar contraseña'), 'sololetras');
    await fireEvent.press(reset.getByRole('button', { name: 'Restablecer contraseña' }));
    expect(reset.getByText(/8 caracteres, con una letra y un número/)).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
    await fireEvent.changeText(reset.getByLabelText('Nueva contraseña'), 'nueva123');
    await fireEvent.changeText(reset.getByLabelText('Confirmar contraseña'), 'nueva123');
    await fireEvent.press(reset.getByRole('button', { name: 'Restablecer contraseña' }));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/login'));
    const failed = await accountSession.login('correo@ejemplo.com', 'secreta');
    expect(failed.ok).toBe(false);
    const entered = await accountSession.login('correo@ejemplo.com', 'nueva123');
    expect(entered.ok).toBe(true);
  });

  const resetFailures: Array<[string, Pick<AuthFailure, 'message' | 'fieldErrors'>]> = [
    ['Por seguridad, prueba con una contraseña diferente.', {
      message: 'Revisa el formulario.',
      fieldErrors: { password: 'Por seguridad, prueba con una contraseña diferente.' },
    }],
    ['El código ya venció. Pide otro.', {
      message: 'Revisa el formulario.',
      fieldErrors: { code: 'El código ya venció. Pide otro.' },
    }],
    ['Intenta de nuevo en unos minutos.', { message: 'Intenta de nuevo en unos minutos.' }],
  ];

  it.each(resetFailures)('mobile-004 CA-07: recuperación muestra %s y conserva el formulario', async (message, failure) => {
    mockParams.email = 'correo@ejemplo.com';
    const reset = jest.spyOn(accountSession, 'resetPassword').mockResolvedValueOnce({ ok: false, status: 422, ...failure });
    try {
      const view = await render(<ResetPasswordRoute />);
      await fireEvent.changeText(view.getByLabelText('Código'), '654321');
      await fireEvent.changeText(view.getByLabelText('Nueva contraseña'), 'válida123');
      await fireEvent.changeText(view.getByLabelText('Confirmar contraseña'), 'válida123');
      await fireEvent.press(view.getByRole('button', { name: 'Restablecer contraseña' }));
      expect(await view.findByText(message)).toBeTruthy();
      expect(view.getByLabelText('Código').props.value).toBe('654321');
      expect(mockReplace).not.toHaveBeenCalled();
    } finally {
      reset.mockRestore();
    }
  });

  it('mobile-004 CA-07: el enlace directo sin correo permite regresar a solicitar un código', async () => {
    const view = await render(<ResetPasswordRoute />);
    expect(view.getByText('Escribe el código de 6 dígitos enviado a tu correo.')).toBeTruthy();
    await fireEvent.press(view.getByRole('button', { name: 'Volver a solicitar el código' }));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('test-ca-08-profile-patch: la edición guarda apodo, nombre y avatar', async () => {
    await accountSession.login('correo@ejemplo.com', 'secreta');
    const settings = await render(<AccountSettingsRoute />);
    await waitFor(() => expect(settings.getByDisplayValue('Ana')).toBeTruthy());
    await fireEvent.changeText(settings.getByLabelText('Nombre'), 'Ana Lucía');
    await fireEvent.changeText(settings.getByLabelText('Apodo'), 'Lucha');
    await fireEvent.press(settings.getByRole('button', { name: 'Editar imagen' }));
    await fireEvent.press(settings.getByRole('button', { name: 'Avatar León' }));
    await fireEvent.press(settings.getByRole('button', { name: 'Guardar perfil' }));
    expect(await settings.findByText('Perfil actualizado.')).toBeTruthy();
    const profile = await accountSession.getProfile();
    expect(profile).toMatchObject({ firstName: 'Ana Lucía', nickname: 'Lucha', avatarCode: 'lion' });
    expect(settings.getByText(/solo el apodo y el avatar/)).toBeTruthy();
  });

  it('test-ca-09-change-password: el cambio mantiene la sesión', async () => {
    await accountSession.login('correo@ejemplo.com', 'secreta');
    const screen = await render(<ChangePasswordRoute />);
    await fireEvent.changeText(screen.getByLabelText('Contraseña actual'), 'secreta');
    await fireEvent.changeText(screen.getByLabelText('Nueva contraseña'), 'nueva123');
    await fireEvent.changeText(screen.getByLabelText('Confirmar contraseña'), 'nueva123');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar contraseña' }));
    expect(await screen.findByText('Contraseña actualizada.')).toBeTruthy();
    expect(accountSession.getStatus()).toBe('authenticated');
    expect(await tokenStorage.read()).not.toBeNull();
  });

  it('CA-09 valida que la contraseña nueva tenga letras y números antes de enviarla', async () => {
    await accountSession.login('correo@ejemplo.com', 'secreta');
    const change = jest.spyOn(accountSession, 'changePassword');
    const screen = await render(<ChangePasswordRoute />);
    await fireEvent.changeText(screen.getByLabelText('Contraseña actual'), 'secreta');
    await fireEvent.changeText(screen.getByLabelText('Nueva contraseña'), 'sololetras');
    await fireEvent.changeText(screen.getByLabelText('Confirmar contraseña'), 'sololetras');
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar contraseña' }));
    expect(screen.getByText(/al menos 8 caracteres, con una letra y un número/)).toBeTruthy();
    expect(change).not.toHaveBeenCalled();
    change.mockRestore();
  });

  const changeFailures: Array<[string, Pick<AuthFailure, 'message' | 'fieldErrors'>]> = [
    ['La contraseña actual no coincide.', {
      message: 'Revisa el formulario.', fieldErrors: { current_password: 'La contraseña actual no coincide.' },
    }],
    ['Por seguridad, prueba con una contraseña diferente.', {
      message: 'Revisa el formulario.', fieldErrors: { password: 'Por seguridad, prueba con una contraseña diferente.' },
    }],
    ['Intenta de nuevo en unos minutos.', { message: 'Intenta de nuevo en unos minutos.' }],
  ];

  it.each(changeFailures)('mobile-004 CA-09: cambio de contraseña muestra %s', async (message, failure) => {
    await accountSession.login('correo@ejemplo.com', 'secreta');
    const change = jest.spyOn(accountSession, 'changePassword').mockResolvedValueOnce({ ok: false, status: 422, ...failure });
    try {
      const view = await render(<ChangePasswordRoute />);
      await fireEvent.changeText(view.getByLabelText('Contraseña actual'), 'secreta');
      await fireEvent.changeText(view.getByLabelText('Nueva contraseña'), 'válida123');
      await fireEvent.changeText(view.getByLabelText('Confirmar contraseña'), 'válida123');
      await fireEvent.press(view.getByRole('button', { name: 'Guardar contraseña' }));
      expect(await view.findByText(message)).toBeTruthy();
      expect(view.queryByText('Contraseña actualizada.')).toBeNull();
      expect(accountSession.getStatus()).toBe('authenticated');
    } finally {
      change.mockRestore();
    }
  });

  it('test-ca-10-delete-account: el borrado limpia los tokens y vuelve al login', async () => {
    await accountSession.login('correo@ejemplo.com', 'secreta');
    const screen = await render(<DeleteAccountRoute />);
    expect(screen.getByText(/definitivo e inmediato/)).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Contraseña'), 'secreta');
    await fireEvent.press(screen.getByRole('button', { name: 'Borrar mi cuenta' }));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/login'));
    expect(accountSession.getStatus()).toBe('guest');
    expect(await tokenStorage.read()).toBeNull();
  });

  it('test-ca-08-profile-unchanged: sin cambios no llama PATCH y avisa', async () => {
    await accountSession.login('correo@ejemplo.com', 'secreta');
    const updateSpy = jest.spyOn(accountSession, 'updateProfile');
    const settings = await render(<AccountSettingsRoute />);
    await waitFor(() => expect(settings.getByDisplayValue('Ana')).toBeTruthy());
    await fireEvent.press(settings.getByRole('button', { name: 'Guardar perfil' }));
    expect(await settings.findByText('No has hecho cambios.')).toBeTruthy();
    expect(updateSpy).not.toHaveBeenCalled();
    updateSpy.mockRestore();
  });

  it('test-ca-08-profile-focus-reset: al salir no persisten avisos de éxito', async () => {
    await accountSession.login('correo@ejemplo.com', 'secreta');
    const first = await render(<AccountSettingsRoute />);
    await waitFor(() => expect(first.getByDisplayValue('Ana')).toBeTruthy());
    await fireEvent.changeText(first.getByLabelText('Nombre'), 'Ana Lucía');
    await fireEvent.press(first.getByRole('button', { name: 'Guardar perfil' }));
    await waitFor(() => expect(first.getByText('Perfil actualizado.')).toBeTruthy());
    await act(async () => {
      first.unmount();
      await Promise.resolve();
    });
    const second = await render(<AccountSettingsRoute />);
    await waitFor(() => expect(second.getByDisplayValue('Ana Lucía')).toBeTruthy());
    expect(second.queryByText('Perfil actualizado.')).toBeNull();
  });

  it('test-ca-09-password-focus-reset: al salir se limpian contraseñas y avisos', async () => {
    await accountSession.login('correo@ejemplo.com', 'secreta');
    const first = await render(<ChangePasswordRoute />);
    await waitFor(() => expect(first.getByLabelText('Contraseña actual')).toBeTruthy());
    await fireEvent.changeText(first.getByLabelText('Contraseña actual'), 'secreta');
    await fireEvent.changeText(first.getByLabelText('Nueva contraseña'), 'nueva123');
    await fireEvent.changeText(first.getByLabelText('Confirmar contraseña'), 'nueva123');
    await fireEvent.press(first.getByRole('button', { name: 'Guardar contraseña' }));
    await waitFor(() => expect(first.getByText('Contraseña actualizada.')).toBeTruthy());
    await act(async () => {
      first.unmount();
      await Promise.resolve();
    });
    const second = await render(<ChangePasswordRoute />);
    await waitFor(() => expect(second.getByLabelText('Contraseña actual')).toBeTruthy());
    expect(second.queryByText('Contraseña actualizada.')).toBeNull();
    expect(second.getByLabelText('Contraseña actual').props.value).toBe('');
    expect(second.getByLabelText('Nueva contraseña').props.value).toBe('');
    expect(second.getByLabelText('Confirmar contraseña').props.value).toBe('');
  });

  it('test-ca-08-profile-ignores-a-second-tap: un segundo toque no repite el guardado', async () => {
    await accountSession.login('correo@ejemplo.com', 'secreta');
    const settings = await render(<AccountSettingsRoute />);
    await waitFor(() => expect(settings.getByDisplayValue('Ana')).toBeTruthy());
    await fireEvent.changeText(settings.getByLabelText('Apodo'), 'Anita2');
    let release: (value: Awaited<ReturnType<typeof accountSession.updateProfile>>) => void = () => undefined;
    const spy = jest.spyOn(accountSession, 'updateProfile').mockImplementation(
      () => new Promise((resolve) => { release = resolve; }),
    );
    try {
      const button = settings.getByRole('button', { name: 'Guardar perfil' });
      await act(async () => {
        const handler = pressHandler(button);
        handler();
        handler();
        await Promise.resolve();
      });
      expect(spy).toHaveBeenCalledTimes(1);
      expect(settings.getByLabelText('Guardando perfil…')).toBeTruthy();
      await act(async () => {
        release({ ok: true, status: 200, message: 'Perfil actualizado.' });
      });
      expect(spy).toHaveBeenCalledTimes(1);
    } finally {
      spy.mockRestore();
    }
  });

  it('test-ca-09-password-ignores-a-second-tap: un segundo toque no repite el cambio de contraseña', async () => {
    await accountSession.login('correo@ejemplo.com', 'secreta');
    const screen = await render(<ChangePasswordRoute />);
    await fireEvent.changeText(screen.getByLabelText('Contraseña actual'), 'secreta');
    await fireEvent.changeText(screen.getByLabelText('Nueva contraseña'), 'nueva123');
    await fireEvent.changeText(screen.getByLabelText('Confirmar contraseña'), 'nueva123');
    let release: (value: Awaited<ReturnType<typeof accountSession.changePassword>>) => void = () => undefined;
    const spy = jest.spyOn(accountSession, 'changePassword').mockImplementation(
      () => new Promise((resolve) => { release = resolve; }),
    );
    try {
      const button = screen.getByRole('button', { name: 'Guardar contraseña' });
      await act(async () => {
        const handler = pressHandler(button);
        handler();
        handler();
        await Promise.resolve();
      });
      expect(spy).toHaveBeenCalledTimes(1);
      expect(screen.getByLabelText('Guardando contraseña…')).toBeTruthy();
      await act(async () => {
        release({ ok: true, status: 200, message: 'Contraseña actualizada.' });
      });
      expect(spy).toHaveBeenCalledTimes(1);
    } finally {
      spy.mockRestore();
    }
  });

  it('test-ca-10-delete-ignores-a-second-tap: un segundo toque no repite el borrado', async () => {
    await accountSession.login('correo@ejemplo.com', 'secreta');
    const screen = await render(<DeleteAccountRoute />);
    await fireEvent.changeText(screen.getByLabelText('Contraseña'), 'secreta');
    let release: (value: Awaited<ReturnType<typeof accountSession.deleteAccount>>) => void = () => undefined;
    const spy = jest.spyOn(accountSession, 'deleteAccount').mockImplementation(
      () => new Promise((resolve) => { release = resolve; }),
    );
    try {
      const button = screen.getByRole('button', { name: 'Borrar mi cuenta' });
      await act(async () => {
        const handler = pressHandler(button);
        handler();
        handler();
        await Promise.resolve();
      });
      expect(spy).toHaveBeenCalledTimes(1);
      expect(screen.getByLabelText('Borrando cuenta…')).toBeTruthy();
      await act(async () => {
        release({ ok: true, status: 200, message: 'Cuenta borrada.' });
      });
      await waitFor(() => expect(mockReplace).toHaveBeenCalledTimes(1));
      expect(mockReplace).toHaveBeenCalledWith('/login');
    } finally {
      spy.mockRestore();
    }
  });
});
