import { useState } from 'react';
import type { ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { GENDERS, GENDER_LABELS, SECTS, SECT_DESCRIPTIONS, SECT_LABELS } from '@xianxia/shared';
import type { Gender, Sect } from '@xianxia/shared';
import { ApiError } from '../api/client';
import { useCharacterStore } from '../stores/characterStore';

export function CharacterCreatePage(): ReactElement {
  const navigate = useNavigate();
  const create = useCharacterStore((s) => s.create);

  const [name, setName] = useState('');
  const [gender, setGender] = useState<Gender>('male');
  const [sect, setSect] = useState<Sect>('qingyun');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      await create({ name, gender, sect });
      navigate('/village', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '创建角色失败');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="xx-center-page">
      <section className="xx-card xx-form-card">
        <h1 className="xx-title">立 道 号</h1>
        <p className="xx-subtitle">— 选 一 派 · 取 一 名 —</p>

        <form onSubmit={handleSubmit} noValidate>
          <div className="xx-form-row">
            <label htmlFor="name">道号</label>
            <input
              id="name"
              type="text"
              className="xx-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              minLength={2}
              maxLength={12}
              placeholder="2~12 个字符"
              required
            />
          </div>

          <div className="xx-form-row">
            <label>性别</label>
            <div style={{ display: 'flex', gap: 8 }}>
              {GENDERS.map((g) => (
                <button
                  type="button"
                  key={g}
                  className="xx-btn xx-btn--ghost"
                  aria-pressed={gender === g}
                  style={{
                    flex: 1,
                    background: gender === g ? 'rgba(216,181,106,0.15)' : 'transparent',
                  }}
                  onClick={() => setGender(g)}
                >
                  {GENDER_LABELS[g]}
                </button>
              ))}
            </div>
          </div>

          <div className="xx-form-row">
            <label>门派</label>
            <div className="xx-sect-grid">
              {SECTS.map((s) => (
                <button
                  type="button"
                  key={s}
                  className="xx-sect-card"
                  aria-pressed={sect === s}
                  onClick={() => setSect(s)}
                >
                  <h4>{SECT_LABELS[s]}</h4>
                  <p>{SECT_DESCRIPTIONS[s]}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="xx-error">{error}</div>

          <button type="submit" className="xx-btn" disabled={busy} style={{ width: '100%' }}>
            {busy ? '请稍候…' : '入 门'}
          </button>
        </form>
      </section>
    </main>
  );
}
