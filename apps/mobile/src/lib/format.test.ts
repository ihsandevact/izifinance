import { expect, test } from '@jest/globals';

import { formatRupiah } from './format';

// Intl inserts a non-breaking space after "Rp"; normalize it for readable assertions.
const fmt = (n: number) => formatRupiah(n).replace(/ /g, ' ');

test('formats whole rupiah with dot thousand separators', () => {
  expect(fmt(85000)).toBe('Rp 85.000');
  expect(fmt(1500000)).toBe('Rp 1.500.000');
  expect(fmt(0)).toBe('Rp 0');
});
