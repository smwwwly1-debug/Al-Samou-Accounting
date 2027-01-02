import React, { useEffect, useState } from 'react';
import { ShieldCheck, LockKeyhole } from 'lucide-react';

const ACTIVATION_CODE = 'DEV2026T';
const ACTIVATION_STORAGE_KEY = 'alsamou.activation.accepted';

export default function ActivationGate({ children }) {
  const [activated, setActivated] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setActivated(localStorage.getItem(ACTIVATION_STORAGE_KEY) === '1');
  }, []);

  function activate(event) {
    event.preventDefault();
    if (code.trim() !== ACTIVATION_CODE) {
      setError('كود التفعيل غير صحيح. تحقق من الكود وحاول مجدداً.');
      return;
    }
    localStorage.setItem(ACTIVATION_STORAGE_KEY, '1');
    setError('');
    setActivated(true);
  }

  if (activated) return children;

  return (
    <main className="activation-screen" dir="rtl">
      <form className="activation-card" onSubmit={activate}>
        <div className="activation-icon"><LockKeyhole size={30} /></div>
        <h1>تفعيل السمعو للمحاسبة</h1>
        <p>أدخل كود التفعيل للمتابعة إلى البرنامج.</p>
        <label htmlFor="activation-code">كود التفعيل</label>
        <input
          id="activation-code"
          type="password"
          autoComplete="off"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          placeholder="أدخل كود التفعيل"
          required
        />
        <button className="primary activation-submit" type="submit">
          <ShieldCheck size={18} /> تحقق وفعّل البرنامج
        </button>
        {error && <div className="activation-error" role="alert">{error}</div>}
      </form>
    </main>
  );
}
