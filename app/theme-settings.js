'use client';
import { useEffect, useRef } from 'react';
import { APP_THEMES } from '../lib/app-themes.js';

export default function ThemeSettings({ value, onChange, onBack }) {
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  return <section className="theme-settings">
    <button type="button" className="settings-back" onClick={onBack}>← Pengaturan</button>
    <h2 ref={heading} tabIndex={-1}>Tema aplikasi</h2>
    <p className="settings-description">Pilih suasana yang nyaman buatmu. Berlaku untuk seluruh aplikasi dan tersimpan di perangkat ini.</p>
    <fieldset className="theme-choice-list">
      <legend className="sr-only">Pilih tema aplikasi</legend>
      {APP_THEMES.map(theme => <label key={theme.id} className={`theme-choice ${value === theme.id ? 'is-selected' : ''}`}>
        <input type="radio" name="application-theme" value={theme.id} checked={value === theme.id} onChange={() => onChange(theme.id)} />
        <span className="theme-choice-copy"><strong>{theme.label}</strong><span>{theme.description}</span></span>
        <span className="theme-mini-preview" data-app-theme={theme.id} aria-hidden="true"><span /><span /></span>
      </label>)}
    </fieldset>
    <p className="settings-footnote">Bawaan sistem, Laut & Mint, dan Senja & Lavender mengikuti mode perangkat. Tema lainnya punya tampilan tetap.</p>
  </section>;
}
