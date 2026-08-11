/**
 * fixtures.ts — built-in sample data so the demo is alive on first paint,
 * with no typing and no env required.
 */

export const SAMPLE_TEXT = `Order log — 2026-08-03
Customer: aji@example.com  (+6281298765432)
Backup contact: ops.team+jt@sub.domain.co.id / 081234567890
Invoice INV-2026-0803 total Rp 1.250.000, ongkir Rp 25.000
Paid via https://pay.example.com/inv/INV-2026-0803?ref=abc
Server 192.168.1.10 responded 200 in 84ms
NPWP toko: 09.254.294.3-407.000
Jadwal kirim: 03/08/2026 dan 2026-08-05
Theme color #1a2B3c, fallback #fff
Second customer: budi_santoso@mail.com, HP 6285712345678, Rp75.000`;

export const DEFAULT_PATTERN = "[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}";
export const DEFAULT_FLAGS = "gm";
