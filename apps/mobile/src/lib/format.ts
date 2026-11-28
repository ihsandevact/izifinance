const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

// Amounts are stored as whole rupiah (integers).
export function formatRupiah(amount: number): string {
  return rupiah.format(amount);
}
