export type WarrantyUnit = 'day' | 'week' | 'month' | 'year';

/**
 * Menghitung tanggal kadaluarsa garansi berdasarkan tanggal mulai, durasi, dan satuan waktu.
 * Mengembalikan string format 'YYYY-MM-DD'.
 */
export const calculateWarrantyExpiry = (
  startDateStr: string,
  duration: number,
  unit: WarrantyUnit
): string => {
  if (!startDateStr || !duration || duration <= 0) return '';
  const parts = startDateStr.split('-');
  if (parts.length < 3) return '';
  
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1; // 0-indexed
  const day = parseInt(parts[2], 10);
  
  const d = new Date(year, month, day);
  if (isNaN(d.getTime())) return '';

  const safeDuration = duration;

  if (unit === 'day') {
    d.setDate(d.getDate() + safeDuration);
  } else if (unit === 'week') {
    d.setDate(d.getDate() + (safeDuration * 7));
  } else if (unit === 'month') {
    d.setMonth(d.getMonth() + safeDuration);
  } else if (unit === 'year') {
    d.setFullYear(d.getFullYear() + safeDuration);
  }

  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

/**
 * Format durasi garansi ke teks ramah baca (Bahasa Indonesia / Inggris).
 */
export const formatWarrantyDuration = (
  duration: number,
  unit: WarrantyUnit,
  lang: 'id' | 'en' = 'id'
): string => {
  if (!duration || duration <= 0) {
    return lang === 'en' ? 'No Warranty' : 'Tanpa Garansi';
  }
  const safeDuration = duration;
  if (lang === 'en') {
    switch (unit) {
      case 'day': return `${safeDuration} Day${safeDuration > 1 ? 's' : ''}`;
      case 'week': return `${safeDuration} Week${safeDuration > 1 ? 's' : ''}`;
      case 'month': return `${safeDuration} Month${safeDuration > 1 ? 's' : ''}`;
      case 'year': return `${safeDuration} Year${safeDuration > 1 ? 's' : ''}`;
      default: return `${safeDuration} Month${safeDuration > 1 ? 's' : ''}`;
    }
  } else {
    switch (unit) {
      case 'day': return `${safeDuration} Hari`;
      case 'week': return `${safeDuration} Minggu`;
      case 'month': return `${safeDuration} Bulan`;
      case 'year': return `${safeDuration} Tahun`;
      default: return `${safeDuration} Bulan`;
    }
  }
};

/**
 * Format tanggal garansi ke string tanggal lokal.
 */
export const formatWarrantyDate = (
  dateStr: string,
  lang: 'id' | 'en' = 'id'
): string => {
  if (!dateStr) return '-';
  const parts = dateStr.split('-');
  if (parts.length < 3) return dateStr;
  
  const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
  if (isNaN(d.getTime())) return dateStr;

  return d.toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
};

/**
 * Logika cerdas konversi otomatis durasi & unit garansi sesuai permintaan user:
 * - Pada 'day': 1-6 tetap hari. Jika 7 (atau >=7), langsung pindah ke 'week' (1 minggu).
 * - Pada 'week': 1-3 tetap minggu. Jika 4 (atau >=4), langsung pindah ke 'bulan' (1 bulan).
 * - Pada 'month': 1-11 tetap bulan. Jika 12 (atau >=12), langsung pindah ke 'tahun' (1 tahun).
 */
export const smartConvertWarranty = (
  newVal: number,
  currentUnit: WarrantyUnit
): { duration: number; unit: WarrantyUnit } => {
  if (newVal <= 0) {
    return { duration: 0, unit: currentUnit };
  }

  if (currentUnit === 'day') {
    if (newVal >= 7) {
      const weeks = Math.floor(newVal / 7);
      if (weeks >= 4) {
        const months = Math.floor(weeks / 4);
        if (months >= 12) {
          const years = Math.floor(months / 12);
          return { duration: years, unit: 'year' };
        }
        return { duration: months, unit: 'month' };
      }
      return { duration: weeks, unit: 'week' };
    }
    return { duration: newVal, unit: 'day' };
  }

  if (currentUnit === 'week') {
    if (newVal >= 4) {
      const months = Math.floor(newVal / 4);
      if (months >= 12) {
        const years = Math.floor(months / 12);
        return { duration: years, unit: 'year' };
      }
      return { duration: months, unit: 'month' };
    }
    return { duration: newVal, unit: 'week' };
  }

  if (currentUnit === 'month') {
    if (newVal >= 12) {
      const years = Math.floor(newVal / 12);
      return { duration: years, unit: 'year' };
    }
    return { duration: newVal, unit: 'month' };
  }

  return { duration: newVal, unit: 'year' };
};

/**
 * Mengubah durasi garansi naik/turun dengan konversi cerdas otomatis antar satuan.
 * - Naik: 6 hari + 1 -> 1 minggu, 3 minggu + 1 -> 1 bulan, 11 bulan + 1 -> 1 tahun.
 * - Turun: 1 tahun - 1 -> 11 bulan, 1 bulan - 1 -> 3 minggu, 1 minggu - 1 -> 6 hari, 1 hari - 1 -> 0.
 */
export const stepWarrantyValue = (
  currentDuration: number,
  currentUnit: WarrantyUnit,
  delta: number
): { duration: number; unit: WarrantyUnit } => {
  if (currentDuration <= 0) {
    if (delta > 0) {
      return { duration: 1, unit: currentUnit };
    }
    return { duration: 0, unit: currentUnit };
  }

  if (delta < 0 && currentDuration === 1) {
    if (currentUnit === 'year') return { duration: 11, unit: 'month' };
    if (currentUnit === 'month') return { duration: 3, unit: 'week' };
    if (currentUnit === 'week') return { duration: 6, unit: 'day' };
    return { duration: 0, unit: 'day' };
  }

  const nextVal = Math.max(0, currentDuration + delta);
  return smartConvertWarranty(nextVal, currentUnit);
};

/**
 * Menyesuaikan durasi ketika pengguna mengganti satuan secara manual.
 */
export const normalizeWarrantyUnit = (
  currentDuration: number,
  nextUnit: WarrantyUnit
): { duration: number; unit: WarrantyUnit } => {
  let newDuration = currentDuration;
  if (newDuration === 0) {
    newDuration = 1;
  } else if (nextUnit === 'day' && newDuration >= 7) {
    newDuration = 6;
  } else if (nextUnit === 'week' && newDuration >= 4) {
    newDuration = 3;
  } else if (nextUnit === 'month' && newDuration >= 12) {
    newDuration = 11;
  }
  return { duration: newDuration, unit: nextUnit };
};

