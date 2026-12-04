import { describe, expect, it } from 'vitest';
import { matchesServiceQuery } from '@/shared/lib/serviceSearch';

describe('Hindi & Hinglish Service Search', () => {
  it('matches Tea when guest searches chai or चाय', () => {
    expect(matchesServiceQuery({ name: 'Tea', description: null }, 'chai')).toBe(true);
    expect(matchesServiceQuery({ name: 'Tea', description: null }, 'चाय')).toBe(true);
  });

  it('matches Drinking Water Bottle when guest searches paani or पानी', () => {
    expect(matchesServiceQuery({ name: 'Drinking Water Bottle', description: null }, 'paani')).toBe(true);
    expect(matchesServiceQuery({ name: 'Drinking Water Bottle', description: null }, 'पानी')).toBe(true);
  });

  it('matches Fresh Towels and Blanket for tauliya / kambal', () => {
    expect(matchesServiceQuery({ name: 'Fresh Towels', description: null }, 'tauliya')).toBe(true);
    expect(matchesServiceQuery({ name: 'Blanket Replacement', description: null }, 'kambal')).toBe(true);
  });

  it('matches Room Cleaning and Iron for safai / istri', () => {
    expect(matchesServiceQuery({ name: 'Complete Room Cleaning', description: null }, 'safai')).toBe(true);
    expect(matchesServiceQuery({ name: 'Iron', description: null }, 'istri')).toBe(true);
  });
});
