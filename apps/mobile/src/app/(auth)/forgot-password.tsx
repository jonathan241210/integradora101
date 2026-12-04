import { useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { ForgotPasswordScreen } from '../../screens/ForgotPasswordScreen';
import { useForgotPasswordFormViewModel } from '../../viewmodels/useAccessViewModels';
import { accountSession } from '../../session/accountSession';

export default function ForgotPasswordRoute() {
  const router = useRouter();
  const form = useForgotPasswordFormViewModel('');
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  const submit = async () => {
    if (inFlight.current) return;
    setServerError(null);
    if (!form.submit()) return;
    inFlight.current = true;
    setBusy(true);
    const email = form.email.trim();
    try {
      const result = await accountSession.forgotPassword(email);
      if (!result.ok) {
        setServerError(result.message);
        return;
      }
      router.push({ pathname: '/reset-password', params: { email } });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  return (
    <ForgotPasswordScreen
      email={form.email}
      error={serverError ?? form.error}
      onEmailChange={form.setEmail}
      onSubmit={() => submit()}
      onBackPress={() => router.back()}
      busy={busy}
    />
  );
}
