import { useState } from 'react';
import type { ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { login, register } from '../api/auth';
import { useAuthStore } from '../stores/authStore';
import { useCharacterStore } from '../stores/characterStore';

type Mode = 'login' | 'register';

export function LoginPage(): ReactElement {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const refreshCharacter = useCharacterStore((s) => s.refresh);

  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      const fn = mode === 'login' ? login : register;
      const res = await fn({ email, password });
      setSession({ token: res.token, accountId: res.accountId, email: res.email });
      if (res.hasCharacter) {
        await refreshCharacter();
        navigate('/village', { replace: true });
      } else {
        navigate('/create', { replace: true });
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '请求失败');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="xx-center-page">
      <section className="xx-card xx-form-card">
        <h1 className="xx-title">仙 侠 纪</h1>
        <p className="xx-subtitle">— 道友请留步 —</p>

        <div className="xx-tabs" role="tablist">
          <button
            role="tab"
            type="button"
            className="xx-tab"
            aria-selected={mode === 'login'}
            onClick={() => setMode('login')}
          >
            登 录
          </button>
          <button
            role="tab"
            type="button"
            className="xx-tab"
            aria-selected={mode === 'register'}
            onClick={() => setMode('register')}
          >
            注 册
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="xx-form-row">
            <label htmlFor="email">邮箱</label>
            <input
              id="email"
              type="email"
              className="xx-input"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="xx-form-row">
            <label htmlFor="password">密码</label>
            <input
              id="password"
              type="password"
              className="xx-input"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
            />
          </div>

          <div className="xx-error">{error}</div>

          <button type="submit" className="xx-btn" disabled={busy} style={{ width: '100%' }}>
            {busy ? '请稍候…' : mode === 'login' ? '入 山' : '立 派'}
          </button>
        </form>
      </section>
    </main>
  );
}
