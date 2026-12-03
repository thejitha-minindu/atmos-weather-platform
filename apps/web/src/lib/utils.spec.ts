import { describe, expect, it } from 'vitest';
import {
  degreesToCompass,
  formatDayLabel,
  formatHourShort,
  formatLocationClock,
  getUvRisk,
} from './utils';

describe('web formatting utilities', () => {
  it('converts wind degrees into 8-point compass directions', () => {
    expect(degreesToCompass(0)).toBe('N');
    expect(degreesToCompass(90)).toBe('E');
    expect(degreesToCompass(220)).toBe('SW');
    expect(degreesToCompass(359)).toBe('N');
  });

  it('classifies UV index risk levels', () => {
    expect(getUvRisk(null).label).toBe('N/A');
    expect(getUvRisk(1.5).label).toBe('Low');
    expect(getUvRisk(4.2).label).toBe('Moderate');
    expect(getUvRisk(6.4).label).toBe('High');
    expect(getUvRisk(9.1).label).toBe('Very High');
    expect(getUvRisk(12).label).toBe('Extreme');
  });

  it('formats location-offset ISO timestamps without browser timezone drift', () => {
    expect(formatLocationClock('2026-08-30T14:15:00+05:30')).toBe('2:15 PM');
    expect(formatLocationClock('2026-08-30T00:05:00-04:00')).toBe('12:05 AM');
    expect(formatHourShort('2026-08-30T15:00:00+05:30')).toBe('3p');
    expect(formatDayLabel('2026-08-30', 0)).toBe('Today');
    expect(formatDayLabel('2026-08-31', 1)).toBe('Tomorrow');
  });
});
