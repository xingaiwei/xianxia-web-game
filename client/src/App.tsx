import { useEffect } from 'react';
import type { ReactElement } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { LoginPage } from './pages/LoginPage';
import { CharacterCreatePage } from './pages/CharacterCreatePage';
import { VillagePage } from './pages/VillagePage';
import { BattlePage } from './pages/BattlePage';
import { ShopPage } from './pages/ShopPage';
import { useAuthStore } from './stores/authStore';
import { useCharacterStore } from './stores/characterStore';

export function App(): ReactElement {
  const hydrate = useAuthStore((s) => s.hydrate);
  const token = useAuthStore((s) => s.token);
  const status = useCharacterStore((s) => s.status);
  const refresh = useCharacterStore((s) => s.refresh);
  const reset = useCharacterStore((s) => s.reset);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (token && status === 'idle') {
      void refresh();
    }
    if (!token && status !== 'idle') {
      reset();
    }
  }, [token, status, refresh, reset]);

  useEffect(() => {
    if (!token) {
      if (location.pathname !== '/login') {
        navigate('/login', { replace: true });
      }
      return;
    }
    if (status === 'absent' && location.pathname !== '/create') {
      navigate('/create', { replace: true });
    } else if (status === 'ready' && (location.pathname === '/login' || location.pathname === '/create')) {
      navigate('/village', { replace: true });
    }
  }, [token, status, location.pathname, navigate]);

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/create" element={<RequireAuth><CharacterCreatePage /></RequireAuth>} />
      <Route path="/village" element={<RequireAuth><RequireCharacter><VillagePage /></RequireCharacter></RequireAuth>} />
      <Route path="/battle/:sessionId" element={<RequireAuth><RequireCharacter><BattlePage /></RequireCharacter></RequireAuth>} />
      <Route path="/shop" element={<RequireAuth><RequireCharacter><ShopPage /></RequireCharacter></RequireAuth>} />
      <Route path="*" element={<Navigate to="/village" replace />} />
    </Routes>
  );
}

function RequireAuth({ children }: { children: ReactElement }): ReactElement {
  const token = useAuthStore((s) => s.token);
  if (!token) return <Navigate to="/login" replace />;
  return children;
}

function RequireCharacter({ children }: { children: ReactElement }): ReactElement {
  const status = useCharacterStore((s) => s.status);
  const character = useCharacterStore((s) => s.character);
  if (status === 'loading' || status === 'idle') {
    return (
      <main className="xx-center-page">
        <p className="xx-subtitle">载入中…</p>
      </main>
    );
  }
  if (!character) return <Navigate to="/create" replace />;
  return children;
}
