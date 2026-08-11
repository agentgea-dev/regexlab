/**
 * library.ts — a small, tested library of common patterns.
 *
 * Each preset ships with sampleMatch (strings it MUST match) and sampleNonMatch
 * (strings it MUST reject). The test suite verifies every preset against the
 * real RegExp engine so there are zero false positives / false negatives in the
 * shipped library. Pure data + helpers, I/O-free.
 */

export interface PatternPreset {
  id: string;
  label: string;
  pattern: string;
  flags: string;
  description: string;
  /** Strings that the pattern MUST match somewhere. */
  sampleMatch: string[];
  /** Strings that the pattern MUST NOT match at all. */
  sampleNonMatch: string[];
}

export const PATTERN_LIBRARY: PatternPreset[] = [
  {
    id: "email",
    label: "Email",
    pattern: "[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}",
    flags: "g",
    description: "Basic email address (local@domain.tld).",
    sampleMatch: ["aji@example.com", "hello.world+tag@sub.domain.co.id"],
    sampleNonMatch: ["not-an-email", "@nope.com", "user@"],
  },
  {
    id: "url",
    label: "URL (http/https)",
    pattern: "https?://[^\\s/$.?#].[^\\s]*",
    flags: "g",
    description: "http or https URL.",
    sampleMatch: ["https://example.com/path?q=1", "http://a.co"],
    sampleNonMatch: ["ftp://example.com", "example.com", "just text"],
  },
  {
    id: "ipv4",
    label: "IPv4 address",
    pattern:
      "\\b(?:(?:25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])\\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])\\b",
    flags: "g",
    description: "Valid dotted-quad IPv4 (0-255 per octet).",
    sampleMatch: ["192.168.1.1", "8.8.8.8", "255.255.255.0"],
    sampleNonMatch: ["999.1.1.1", "1.2.3", "abc.def.ghi.jkl"],
  },
  {
    id: "phone_id",
    label: "No. HP Indonesia (08.. / +62)",
    pattern: "(?:\\+62|62|0)8[1-9][0-9]{6,10}",
    flags: "g",
    description: "Indonesian mobile number in 08xx, 62xx or +62 form.",
    sampleMatch: ["081234567890", "+6281298765432", "6285712345678"],
    sampleNonMatch: ["12345", "0211234567", "+1 555 0100"],
  },
  {
    id: "date_iso",
    label: "Tanggal ISO (YYYY-MM-DD)",
    pattern: "\\b\\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\\d|3[01])\\b",
    flags: "g",
    description: "ISO date, e.g. 2026-08-03.",
    sampleMatch: ["2026-08-03", "1999-12-31"],
    sampleNonMatch: ["2026-13-01", "2026-00-10", "03/08/2026"],
  },
  {
    id: "date_dmy",
    label: "Tanggal DD/MM/YYYY",
    pattern: "\\b(?:0[1-9]|[12]\\d|3[01])/(?:0[1-9]|1[0-2])/\\d{4}\\b",
    flags: "g",
    description: "Day/Month/Year with slashes, e.g. 03/08/2026.",
    sampleMatch: ["03/08/2026", "31/12/1999"],
    sampleNonMatch: ["32/01/2026", "03-08-2026", "1/2/26"],
  },
  {
    id: "rupiah",
    label: "Nominal Rupiah (Rp)",
    pattern: "Rp\\s?\\d{1,3}(?:\\.\\d{3})*(?:,\\d{2})?",
    flags: "g",
    description: "Rupiah amount with thousands dots, e.g. Rp 1.250.000.",
    sampleMatch: ["Rp 1.250.000", "Rp75.000", "Rp 12.500,50"],
    sampleNonMatch: ["USD 10", "1250000", "Rpx"],
  },
  {
    id: "npwp",
    label: "NPWP (xx.xxx.xxx.x-xxx.xxx)",
    pattern: "\\b\\d{2}\\.\\d{3}\\.\\d{3}\\.\\d-\\d{3}\\.\\d{3}\\b",
    flags: "g",
    description: "Indonesian tax ID (NPWP) format.",
    sampleMatch: ["09.254.294.3-407.000"],
    sampleNonMatch: ["1234567890", "09.254.294-407.000"],
  },
  {
    id: "slug",
    label: "URL slug",
    pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$",
    flags: "",
    description: "Lowercase hyphen-separated slug (whole string).",
    sampleMatch: ["hello-world", "produk-terbaik-2026", "abc"],
    sampleNonMatch: ["Hello World", "-leading", "double--dash"],
  },
  {
    id: "hex_color",
    label: "Hex color (#rgb / #rrggbb)",
    pattern: "#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})\\b",
    flags: "g",
    description: "CSS hex color code.",
    sampleMatch: ["#fff", "#1a2B3c"],
    sampleNonMatch: ["#12", "#gggggg", "123456"],
  },
];

export function getPreset(id: string): PatternPreset | undefined {
  return PATTERN_LIBRARY.find((p) => p.id === id);
}
