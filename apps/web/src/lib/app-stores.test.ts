import { describe, expect, it } from 'vitest';

import { phoneStore, WAITING_FOR_APPLE } from './app-stores';
import { findProduct } from './shop/catalog';

describe('phoneStore', () => {
  it('picks the store of the phone and nothing on a computer', () => {
    expect(phoneStore('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1')).toBe(
      'apple',
    );
    expect(phoneStore('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) CriOS/120 Mobile Safari')).toBe(
      'apple',
    );
    expect(phoneStore('Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile Safari/537.36')).toBe(
      'google',
    );
    expect(phoneStore('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120')).toBeNull();
  });
});

describe('WAITING_FOR_APPLE', () => {
  it('names only products of the catalog', () => {
    for (const id of WAITING_FOR_APPLE) expect(findProduct(id)).not.toBeNull();
  });
});
