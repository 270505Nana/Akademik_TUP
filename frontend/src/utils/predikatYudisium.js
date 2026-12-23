/**
 * Pratinjau predikat yudisium (sama dengan BE generatePredikatYudisium):
 * Summa Cumlaude → Sempurna, Cumlaude → Dengan Pujian,
 * Non Cumlaude → Sangat Memuaskan (IPK ≥ 3.01) / Memuaskan, lainnya → tanpa predikat.
 */

export const PREDIKAT_YUDISIUM = {
  SEMPURNA: 'Sempurna',
  DENGAN_PUJIAN: 'Dengan Pujian',
  SANGAT_MEMUASKAN: 'Sangat Memuaskan',
  MEMUASKAN: 'Memuaskan',
};

export const PENGAJUAN_CUMLAUDE_FINAL = {
  NON: 'Non Cumlaude',
  CUMLAUDE: 'Cumlaude',
  SUMMA: 'Summa Cumlaude',
};

/** Samakan nilai form ("Pengajuan Cumlaude", dst.) dengan nilai BE ("Cumlaude", dst.). */
export const normalizePengajuanCumlaude = (value) => {
  if (value === undefined || value === null) return null;
  const v = String(value).trim().toLowerCase().replace(/\s+/g, '');
  if (!v) return null;
  if (v.includes('non') || v.includes('tidak')) return PENGAJUAN_CUMLAUDE_FINAL.NON;
  if (v.includes('summa')) return PENGAJUAN_CUMLAUDE_FINAL.SUMMA;
  if (v.includes('cumlaude')) return PENGAJUAN_CUMLAUDE_FINAL.CUMLAUDE;
  return null;
};

const toNumber = (ipk) => {
  if (ipk === undefined || ipk === null || ipk === '') return null;
  const n = Number(ipk);
  return Number.isNaN(n) ? null : n;
};

export const hitungPredikatYudisium = ({ ipk, pengajuanCumlaudeFinal }) => {
  const final = normalizePengajuanCumlaude(pengajuanCumlaudeFinal);

  if (final === PENGAJUAN_CUMLAUDE_FINAL.SUMMA) return PREDIKAT_YUDISIUM.SEMPURNA;
  if (final === PENGAJUAN_CUMLAUDE_FINAL.CUMLAUDE) return PREDIKAT_YUDISIUM.DENGAN_PUJIAN;
  if (final === PENGAJUAN_CUMLAUDE_FINAL.NON) {
    const nilai = toNumber(ipk);
    return nilai !== null && nilai >= 3.01 ? PREDIKAT_YUDISIUM.SANGAT_MEMUASKAN : PREDIKAT_YUDISIUM.MEMUASKAN;
  }
  return '';
};

/** Batas akhir periode (sama dengan BE): endDate 00:00Z diperpanjang ke 23:59:59Z UTC, selain itu apa adanya. */
export const getEndOfPeriod = (period) => {
  if (!period?.endDate) return null;
  const d = new Date(period.endDate);
  if (Number.isNaN(d.getTime())) return null;
  const isDateOnly =
    d.getUTCHours() === 0 &&
    d.getUTCMinutes() === 0 &&
    d.getUTCSeconds() === 0 &&
    d.getUTCMilliseconds() === 0;
  if (isDateOnly) d.setUTCHours(23, 59, 59, 999);
  return d;
};

/** Tahap 3 terbuka setelah periode pelaksanaan berakhir. */
export const isPelaksanaanYudisiumSelesai = (period, now = new Date()) => {
  const end = getEndOfPeriod(period);
  return Boolean(end) && now > end;
};
