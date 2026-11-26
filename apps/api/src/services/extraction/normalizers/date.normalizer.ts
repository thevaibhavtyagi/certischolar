export interface DateNormalizationResult {
  normalized: string | null; // ISO YYYY-MM-DD
  raw: string;
  isValid: boolean;
}

const MONTH_NAMES: Record<string, string> = {
  jan: '01', january: '01',
  feb: '02', february: '02',
  mar: '03', march: '03',
  apr: '04', april: '04',
  may: '05',
  jun: '06', june: '06',
  jul: '07', july: '07',
  aug: '08', august: '08',
  sep: '09', sept: '09', september: '09',
  oct: '10', october: '10',
  nov: '11', november: '11',
  dec: '12', december: '12',
};

/**
 * Normalizes common Indian document date formats to standard ISO YYYY-MM-DD
 */
export function normalizeDate(raw: string): DateNormalizationResult {
  if (!raw || typeof raw !== 'string') {
    return { normalized: null, raw: String(raw || ''), isValid: false };
  }

  const cleaned = raw.trim();

  // Pattern 1: DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
  const dmyMatch = cleaned.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})$/);
  if (dmyMatch && dmyMatch[1] && dmyMatch[2] && dmyMatch[3]) {
    const day = parseInt(dmyMatch[1], 10);
    const month = parseInt(dmyMatch[2], 10);
    const year = parseInt(dmyMatch[3], 10);

    if (isValidDate(year, month, day)) {
      const iso = `${year.toString().padStart(4, '0')}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
      return { normalized: iso, raw, isValid: true };
    }
  }

  // Pattern 2: YYYY-MM-DD or YYYY/MM/DD
  const ymdMatch = cleaned.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
  if (ymdMatch && ymdMatch[1] && ymdMatch[2] && ymdMatch[3]) {
    const year = parseInt(ymdMatch[1], 10);
    const month = parseInt(ymdMatch[2], 10);
    const day = parseInt(ymdMatch[3], 10);

    if (isValidDate(year, month, day)) {
      const iso = `${year.toString().padStart(4, '0')}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
      return { normalized: iso, raw, isValid: true };
    }
  }

  // Pattern 3: DD Month YYYY (e.g. "15 August 2004" or "05-Jan-2023" or "24 Dec 2021")
  const wordMonthMatch = cleaned.match(/^(\d{1,2})[\s\-\/\.]*([A-Za-z]+)[\s\-\/\.]*(\d{4})$/);
  if (wordMonthMatch && wordMonthMatch[1] && wordMonthMatch[2] && wordMonthMatch[3]) {
    const day = parseInt(wordMonthMatch[1], 10);
    const monthKey = wordMonthMatch[2].toLowerCase();
    const year = parseInt(wordMonthMatch[3], 10);
    const monthStr = MONTH_NAMES[monthKey];

    if (monthStr) {
      const month = parseInt(monthStr, 10);
      if (isValidDate(year, month, day)) {
        const iso = `${year.toString().padStart(4, '0')}-${monthStr}-${day.toString().padStart(2, '0')}`;
        return { normalized: iso, raw, isValid: true };
      }
    }
  }

  // Pattern 4: Embedded date within text (e.g. "Dated: 12/05/2023")
  const embeddedMatch = cleaned.match(/(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})/);
  if (embeddedMatch && embeddedMatch[1] && embeddedMatch[2] && embeddedMatch[3]) {
    const day = parseInt(embeddedMatch[1], 10);
    const month = parseInt(embeddedMatch[2], 10);
    const year = parseInt(embeddedMatch[3], 10);

    if (isValidDate(year, month, day)) {
      const iso = `${year.toString().padStart(4, '0')}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
      return { normalized: iso, raw, isValid: true };
    }
  }

  return { normalized: null, raw, isValid: false };
}

function isValidDate(year: number, month: number, day: number): boolean {
  if (year < 1900 || year > 2100) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;

  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}
