import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PROCEDURAL_THEMES,
  getUnlockedThemes,
  isThemeUnlocked,
  resolveActiveThemeId,
} from './themes';
import {
  DEFAULT_USER_SETTINGS,
  getShakeScale,
  normalizeUserSettings,
} from '../game/settings';

test('Procedural theme catalog defines 6 valid Act themes with distinct patterns', () => {
  assert.equal(PROCEDURAL_THEMES.length, 6);
  const ids = new Set(PROCEDURAL_THEMES.map((t) => t.id));
  assert.equal(ids.size, 6);

  for (const theme of PROCEDURAL_THEMES) {
    assert.ok(theme.bpm >= 80 && theme.bpm <= 160, `${theme.id} bpm out of range`);
    assert.ok(theme.scale.length >= 8, `${theme.id} scale too short`);
    assert.equal(theme.bassPattern.length, theme.stepsPerBar);
    assert.equal(theme.arpeggioPattern.length, theme.stepsPerBar);
    assert.equal(theme.percPattern.length, theme.stepsPerBar);
  }
});

test('Industrial Forge and Clockwork Waltz are unlocked initially; Acts III-VI unlock progressively', () => {
  assert.equal(isThemeUnlocked('industrial-forge', 0), true);
  assert.equal(isThemeUnlocked('clockwork-waltz', 0), true);
  assert.equal(isThemeUnlocked('observatory-organ', 0), false);
  assert.equal(isThemeUnlocked('observatory-organ', 1), false);
  assert.equal(isThemeUnlocked('observatory-organ', 2), true);
  assert.equal(isThemeUnlocked('celestial-carillon', 4), false);
  assert.equal(isThemeUnlocked('celestial-carillon', 5), true);

  assert.equal(getUnlockedThemes(0).length, 2);
  assert.equal(getUnlockedThemes(3).length, 4);
  assert.equal(getUnlockedThemes(5).length, 6);
});

test('resolveActiveThemeId respects auto act progression and falls back safely for locked themes', () => {
  // Manual mode with unlocked theme
  assert.equal(resolveActiveThemeId('manual', 'clockwork-waltz', 0, 0), 'clockwork-waltz');
  // Manual mode attempting locked theme falls back to industrial-forge
  assert.equal(resolveActiveThemeId('manual', 'eclipse-fugue', 0, 1), 'industrial-forge');
  // Auto mode tracks current Act when unlocked
  assert.equal(resolveActiveThemeId('auto', 'industrial-forge', 0, 5), 'industrial-forge');
  assert.equal(resolveActiveThemeId('auto', 'industrial-forge', 1, 5), 'clockwork-waltz');
  assert.equal(resolveActiveThemeId('auto', 'industrial-forge', 4, 5), 'eclipse-fugue');
  // Auto mode falls back if act theme is locked
  assert.equal(resolveActiveThemeId('auto', 'clockwork-waltz', 4, 1), 'industrial-forge');
});

test('normalizeUserSettings clamps volumes, validates enums, and preserves valid user preferences', () => {
  assert.deepEqual(normalizeUserSettings(undefined), DEFAULT_USER_SETTINGS);

  const normalized = normalizeUserSettings({
    musicEnabled: true,
    musicVolume: 1.8,
    sfxVolume: -0.4,
    themeMode: 'auto',
    selectedThemeId: 'clockwork-waltz',
    clickProfile: 'typewriter',
    metronomeEnabled: true,
    metronomeBpm: 120,
    shakeIntensity: 'subtle',
    particleDensity: 'reduced',
    canvasPalette: 'astral-cobalt',
  });

  assert.equal(normalized.musicEnabled, true);
  assert.equal(normalized.musicVolume, 1);
  assert.equal(normalized.sfxVolume, 0);
  assert.equal(normalized.themeMode, 'auto');
  assert.equal(normalized.selectedThemeId, 'clockwork-waltz');
  assert.equal(normalized.clickProfile, 'typewriter');
  assert.equal(normalized.metronomeEnabled, true);
  assert.equal(normalized.metronomeBpm, 120);
  assert.equal(normalized.shakeIntensity, 'subtle');
  assert.equal(normalized.particleDensity, 'reduced');
  assert.equal(normalized.canvasPalette, 'astral-cobalt');

  assert.equal(getShakeScale('normal'), 1);
  assert.equal(getShakeScale('subtle'), 0.45);
  assert.equal(getShakeScale('off'), 0);
});
