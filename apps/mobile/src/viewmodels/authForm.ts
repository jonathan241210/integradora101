import { AccountSessionStatus } from '../session/accountSession';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const PASSWORD_REQUIREMENTS = 'La contraseña debe tener al menos 8 caracteres, con letras y números.';

export function meetsPasswordRequirements(password: string): boolean {
  return [...password].length >= 8 && /\p{L}/u.test(password) && /\p{N}/u.test(password);
}

export type RegistrationField = 'first_name' | 'nickname' | 'email' | 'password' | 'password_confirmation'
  | 'is_adult' | 'privacy_notice_version' | 'avatar_code';
export type RegistrationIssue = { step: number; field: RegistrationField; message: string };

const registrationSteps: Record<RegistrationField, number> = {
  first_name: 0, nickname: 0, email: 0, password: 1, password_confirmation: 1,
  is_adult: 1, privacy_notice_version: 1, avatar_code: 2,
};

export function registrationIssue(field: string, message: string): RegistrationIssue | null {
  if (!Object.prototype.hasOwnProperty.call(registrationSteps, field)) return null;
  const knownField = field as RegistrationField;
  return { step: registrationSteps[knownField], field: knownField, message };
}

export function validateRegistrationStep(step: number, input: {
  firstName: string; nickname: string; email: string; password: string; confirmation: string;
  isAdult: boolean; acceptedPrivacy: boolean; avatarCode: string | null;
}): RegistrationIssue | null {
  if (step === 0) {
    const firstName = input.firstName.trim();
    const nickname = input.nickname.trim();
    const email = input.email.trim();
    if (!firstName) return registrationIssue('first_name', 'Escribe tu nombre.');
    if ([...firstName].length > 255) return registrationIssue('first_name', 'Escribe un nombre de hasta 255 caracteres.');
    if (!nickname) return registrationIssue('nickname', 'Escribe tu apodo.');
    if ([...nickname].length > 100) return registrationIssue('nickname', 'Escribe un apodo de hasta 100 caracteres.');
    if (email.length > 255 || !EMAIL_PATTERN.test(email)) return registrationIssue('email', 'Escribe un correo válido.');
  }
  if (step === 1) {
    if (!meetsPasswordRequirements(input.password)) return registrationIssue('password', PASSWORD_REQUIREMENTS);
    if (input.password !== input.confirmation) {
      return registrationIssue('password_confirmation', 'La confirmación no coincide con la contraseña.');
    }
    if (!input.isAdult) return registrationIssue('is_adult', 'Confirma que eres mayor de 18 años.');
    if (!input.acceptedPrivacy) return registrationIssue('privacy_notice_version', 'Acepta el aviso de privacidad.');
  }
  if (step === 2 && !input.avatarCode) return registrationIssue('avatar_code', 'Elige un avatar del catálogo.');
  return null;
}

export interface RegisterInput {
  username: string;
  email: string;
  password: string;
  confirmation: string;
}

export interface ResetPasswordInput {
  code: string;
  password: string;
  confirmation: string;
}

export function validateLogin(email: string, password: string): string | null {
  if (!email.trim() || !password) return 'Escribe tu correo y tu contraseña.';
  if (!EMAIL_PATTERN.test(email.trim())) return 'Escribe un correo válido.';
  return null;
}

export function validateRegister(input: RegisterInput): string | null {
  if (!input.username.trim() || !input.email.trim() || !input.password || !input.confirmation) {
    return 'Completa nombre de usuario, correo, contraseña y confirmación.';
  }
  if (!EMAIL_PATTERN.test(input.email.trim())) return 'Escribe un correo válido.';
  if (input.password !== input.confirmation) return 'La confirmación no coincide con la contraseña.';
  return null;
}

export function validateForgotPassword(email: string): string | null {
  if (!email.trim()) return 'Escribe tu correo.';
  if (!EMAIL_PATTERN.test(email.trim())) return 'Escribe un correo válido.';
  return null;
}

export function validateResetPassword(input: ResetPasswordInput): string | null {
  if (!/^\d{6}$/.test(input.code.trim())) return 'Escribe el código de 6 dígitos.';
  if (!input.password || !input.confirmation) return 'Escribe y confirma la nueva contraseña.';
  if (!meetsPasswordRequirements(input.password)) return PASSWORD_REQUIREMENTS;
  if (input.password !== input.confirmation) return 'La confirmación no coincide con la contraseña.';
  return null;
}

export interface ProfileEditFields {
  firstName: string;
  nickname: string;
  avatarCode: string;
}

export function profileUnchanged(saved: ProfileEditFields, current: ProfileEditFields): boolean {
  return (
    saved.firstName.trim() === current.firstName.trim()
    && saved.nickname.trim() === current.nickname.trim()
    && saved.avatarCode === current.avatarCode
  );
}

export function nextGateRoute(status: AccountSessionStatus, inAuthGroup: boolean): '/login' | '/' | null {
  if (status === 'bootstrapping') return null;
  if (status === 'guest' && !inAuthGroup) return '/login';
  if (status === 'authenticated' && inAuthGroup) return '/';
  return null;
}
