import { useRef, useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { RegisterScreen } from '../../screens/RegisterScreen';
import { AvatarCode } from '../../constants/avatarCatalog';
import { accountSession } from '../../session/accountSession';
import { registrationIssue, validateRegistrationStep, type RegistrationIssue } from '../../viewmodels/authForm';

export default function RegisterRoute() {
  const router = useRouter();
  const [firstName, setFirstName] = useState('');
  const [nickname, setNickname] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [avatarCode, setAvatarCode] = useState<AvatarCode | null>(null);
  const [isAdult, setIsAdult] = useState(false);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [privacyVersion, setPrivacyVersion] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [issue, setIssue] = useState<RegistrationIssue | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  useEffect(() => {
    void accountSession.getPrivacyNotice().then((notice) => setPrivacyVersion(notice.version)).catch(() => setPrivacyVersion('2026-10'));
  }, []);

  const submit = async () => {
    if (inFlight.current) return;
    setError(null);
    setIssue(null);
    for (const step of [0, 1, 2]) {
      const validation = validateRegistrationStep(step, {
        firstName, nickname, email, password, confirmation, isAdult, acceptedPrivacy, avatarCode,
      });
      if (validation) {
        setIssue(validation);
        return;
      }
    }
    if (!privacyVersion) {
      setError('Espera a que se cargue el aviso de privacidad.');
      return;
    }
    if (!avatarCode) return;
    inFlight.current = true;
    setBusy(true);
    try {
      const result = await accountSession.register({
        email,
        firstName,
        nickname,
        password,
        avatarCode,
        isAdult,
        privacyNoticeVersion: privacyVersion,
      });
      if (!result.ok) {
        const [first] = Object.entries(result.fieldErrors ?? {})
          .flatMap(([field, message]) => registrationIssue(field, message) ?? [])
          .sort((a, b) => a.step - b.step);
        if (first) setIssue(first);
        else setError(result.message);
        return;
      }
      router.replace({ pathname: '/verify-email', params: { email: email.trim() } });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  return (
    <RegisterScreen
      firstName={firstName}
      nickname={nickname}
      email={email}
      password={password}
      confirmation={confirmation}
      avatarCode={avatarCode}
      isAdult={isAdult}
      acceptedPrivacy={acceptedPrivacy}
      error={error}
      serverIssue={issue}
      onFirstNameChange={setFirstName}
      onNicknameChange={setNickname}
      onEmailChange={setEmail}
      onPasswordChange={setPassword}
      onConfirmationChange={setConfirmation}
      onAvatarChange={setAvatarCode}
      onToggleAdult={() => setIsAdult((value) => !value)}
      onTogglePrivacy={() => setAcceptedPrivacy((value) => !value)}
      onOpenPrivacy={() => router.push('/privacy-notice')}
      onSubmit={() => submit()}
      onBackPress={() => router.back()}
      busy={busy}
    />
  );
}
