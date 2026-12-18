const brlFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export function formatBRL(cents: number): string {
  return brlFormatter.format((cents || 0) / 100);
}

export function centsToInputString(cents: number): string {
  if (!cents || cents <= 0) return '';
  return (cents / 100).toFixed(2).replace('.', ',');
}

/**
 * Converte uma entrada textual em reais (ex: "12,50", "1.250,00", "45", "12.50") para centavos inteiros.
 */
export function parseBRLToCents(raw: string): number {
  const cleaned = raw.replace(/[^\d.,]/g, '').trim();
  if (!cleaned) return 0;

  let normalized = cleaned;
  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');

  if (hasComma && hasDot) {
    // Assume formato brasileiro: pontos de milhar e vírgula decimal (1.250,50)
    const lastComma = cleaned.lastIndexOf(',');
    const lastDot = cleaned.lastIndexOf('.');
    if (lastComma > lastDot) {
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (hasComma) {
    const parts = cleaned.split(',');
    const decimals = parts.pop() || '';
    const intPart = parts.join('');
    normalized = `${intPart}.${decimals}`;
  } else if (hasDot) {
    const parts = cleaned.split('.');
    if (parts.length > 2) {
      // Múltiplos pontos são separadores de milhar
      normalized = parts.join('');
    } else if (parts.length === 2 && parts[1].length === 3) {
      // Ex: 1.000 -> mil reais
      normalized = parts.join('');
    }
  }

  const parsed = Number.parseFloat(normalized);
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  return Math.round(parsed * 100);
}

export function toLocalISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayISO(): string {
  return toLocalISODate(new Date());
}

export function getCurrentYearMonth(): string {
  return getTodayISO().slice(0, 7);
}

export function parseLocalDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map((n) => Number.parseInt(n, 10));
  return new Date(y, (m || 1) - 1, d || 1);
}

export function shiftDateISO(iso: string, deltaDays: number): string {
  const d = parseLocalDate(iso);
  d.setDate(d.getDate() + deltaDays);
  return toLocalISODate(d);
}

export function formatDateShort(iso: string): string {
  if (!iso || iso.length !== 10) return iso;
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

const WEEKDAYS_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MONTHS_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MONTHS_FULL = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export function formatDateGroupHeader(iso: string): string {
  const today = getTodayISO();
  const yesterday = shiftDateISO(today, -1);
  const d = parseLocalDate(iso);
  const day = String(d.getDate()).padStart(2, '0');
  const month = MONTHS_SHORT[d.getMonth()] || '';
  const weekday = WEEKDAYS_SHORT[d.getDay()] || '';

  if (iso === today) return `Hoje · ${day} de ${month}`;
  if (iso === yesterday) return `Ontem · ${day} de ${month}`;
  return `${weekday}, ${day} de ${month} de ${d.getFullYear()}`;
}

export interface WeekBounds {
  startISO: string; // Segunda-feira
  endISO: string; // Domingo
  days: { iso: string; label: string; dayNum: string }[];
}

/**
 * Calcula o intervalo semanal começando na segunda-feira e terminando no domingo.
 */
export function getWeekBounds(referenceISO: string): WeekBounds {
  const date = parseLocalDate(referenceISO);
  const dayOfWeek = date.getDay(); // 0 = Dom, 1 = Seg, ..., 6 = Sáb
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

  const monday = new Date(date);
  monday.setDate(date.getDate() + diffToMonday);

  const mondayISO = toLocalISODate(monday);
  const sundayISO = shiftDateISO(mondayISO, 6);

  const labels = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
  const days = labels.map((label, index) => {
    const iso = shiftDateISO(mondayISO, index);
    return {
      iso,
      label,
      dayNum: iso.slice(8, 10),
    };
  });

  return {
    startISO: mondayISO,
    endISO: sundayISO,
    days,
  };
}

export function getMonthBounds(yearMonth: string): {
  startISO: string;
  endISO: string;
  label: string;
} {
  const [yStr, mStr] = yearMonth.split('-');
  const year = Number.parseInt(yStr, 10);
  const monthIdx = Number.parseInt(mStr, 10) - 1;
  const lastDay = new Date(year, monthIdx + 1, 0).getDate();
  const startISO = `${yStr}-${mStr}-01`;
  const endISO = `${yStr}-${mStr}-${String(lastDay).padStart(2, '0')}`;
  const label = `${MONTHS_FULL[monthIdx] || mStr} de ${year}`;
  return { startISO, endISO, label };
}

export function shiftYearMonth(yearMonth: string, deltaMonths: number): string {
  const [yStr, mStr] = yearMonth.split('-');
  const d = new Date(Number.parseInt(yStr, 10), Number.parseInt(mStr, 10) - 1 + deltaMonths, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
