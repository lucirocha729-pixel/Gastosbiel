import { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Minus,
} from 'lucide-react';
import type { Category, Expense, ReportPeriod } from '../types';
import {
  formatBRL,
  formatDateGroupHeader,
  formatDateShort,
  getCurrentYearMonth,
  getMonthBounds,
  getTodayISO,
  getWeekBounds,
  shiftDateISO,
  shiftYearMonth,
} from '../utils/format';

interface ReportsViewProps {
  expenses: Expense[];
  categories: Category[];
  isLoading: boolean;
}

interface ComparisonCardProps {
  label: string;
  currentLabel: string;
  previousLabel: string;
  currentCents: number;
  previousCents: number;
}

function ComparisonCard({
  label,
  currentLabel,
  previousLabel,
  currentCents,
  previousCents,
}: ComparisonCardProps) {
  const diffCents = currentCents - previousCents;
  const pctDiff =
    previousCents > 0
      ? Math.round((diffCents / previousCents) * 100)
      : currentCents > 0
        ? 100
        : 0;

  const isHigher = diffCents > 0;
  const isLower = diffCents < 0;

  return (
    <div className="p-4 rounded-2xl bg-[#101713] border border-[#294333]">
      <p className="text-xs font-semibold text-[#9EC2AA]">{label}</p>
      <div className="mt-2 flex items-baseline justify-between gap-2">
        <span className="text-lg font-bold font-mono tabular-nums text-[#F5FFF7]">
          {formatBRL(currentCents)}
        </span>
        <span
          className={`inline-flex items-center gap-1 text-xs font-mono tabular-nums font-bold ${
            isLower
              ? 'text-[#65FF91]'
              : isHigher
                ? 'text-amber-400'
                : 'text-[#9EC2AA]'
          }`}
        >
          {isHigher && <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />}
          {isLower && <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />}
          {!isHigher && !isLower && <Minus className="w-3.5 h-3.5" aria-hidden="true" />}
          {diffCents > 0 ? '+' : ''}
          {formatBRL(diffCents)} ({diffCents > 0 ? '+' : ''}
          {pctDiff}%)
        </span>
      </div>
      <p className="text-xs text-[#7DA48C] mt-1.5 font-mono tabular-nums">
        {currentLabel} vs. {previousLabel}: {formatBRL(previousCents)}
      </p>
    </div>
  );
}

export function ReportsView({ expenses, categories, isLoading }: ReportsViewProps) {
  const [periodType, setPeriodType] = useState<ReportPeriod>('weekly');
  const [selectedDay, setSelectedDay] = useState(() => getTodayISO());
  const [selectedWeekRef, setSelectedWeekRef] = useState(() => getTodayISO());
  const [selectedMonth, setSelectedMonth] = useState(() => getCurrentYearMonth());

  const todayISO = getTodayISO();
  const yesterdayISO = useMemo(() => shiftDateISO(todayISO, -1), [todayISO]);
  const currentWeekBounds = useMemo(() => getWeekBounds(todayISO), [todayISO]);
  const previousWeekBounds = useMemo(
    () => getWeekBounds(shiftDateISO(todayISO, -7)),
    [todayISO],
  );
  const currentYM = getCurrentYearMonth();
  const previousYM = useMemo(() => shiftYearMonth(currentYM, -1), [currentYM]);
  const currentMonthBounds = useMemo(() => getMonthBounds(currentYM), [currentYM]);
  const previousMonthBounds = useMemo(() => getMonthBounds(previousYM), [previousYM]);

  const categoryColorMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) {
      map.set(c.id, c.color);
      map.set(c.name.toLowerCase(), c.color);
    }
    return map;
  }, [categories]);

  const summaryTotals = useMemo(() => {
    let todayCents = 0;
    let yesterdayCents = 0;
    let weekCents = 0;
    let prevWeekCents = 0;
    let monthCents = 0;
    let prevMonthCents = 0;
    let totalCents = 0;

    for (const exp of expenses) {
      totalCents += exp.amountCents;
      if (exp.date === todayISO) todayCents += exp.amountCents;
      if (exp.date === yesterdayISO) yesterdayCents += exp.amountCents;
      if (exp.date >= currentWeekBounds.startISO && exp.date <= currentWeekBounds.endISO) {
        weekCents += exp.amountCents;
      }
      if (exp.date >= previousWeekBounds.startISO && exp.date <= previousWeekBounds.endISO) {
        prevWeekCents += exp.amountCents;
      }
      if (exp.date >= currentMonthBounds.startISO && exp.date <= currentMonthBounds.endISO) {
        monthCents += exp.amountCents;
      }
      if (exp.date >= previousMonthBounds.startISO && exp.date <= previousMonthBounds.endISO) {
        prevMonthCents += exp.amountCents;
      }
    }

    return {
      todayCents,
      yesterdayCents,
      weekCents,
      prevWeekCents,
      monthCents,
      prevMonthCents,
      totalCents,
    };
  }, [
    expenses,
    todayISO,
    yesterdayISO,
    currentWeekBounds,
    previousWeekBounds,
    currentMonthBounds,
    previousMonthBounds,
  ]);

  const periodRange = useMemo(() => {
    if (periodType === 'daily') {
      return {
        startISO: selectedDay,
        endISO: selectedDay,
        title: formatDateGroupHeader(selectedDay),
        subtitle: `Dia ${formatDateShort(selectedDay)}`,
        weekDays: null,
      };
    }

    if (periodType === 'weekly') {
      const bounds = getWeekBounds(selectedWeekRef);
      return {
        startISO: bounds.startISO,
        endISO: bounds.endISO,
        title: `${formatDateShort(bounds.startISO)} a ${formatDateShort(bounds.endISO)}`,
        subtitle: 'Semana de segunda-feira a domingo',
        weekDays: bounds.days,
      };
    }

    const monthBounds = getMonthBounds(selectedMonth);
    return {
      startISO: monthBounds.startISO,
      endISO: monthBounds.endISO,
      title: monthBounds.label,
      subtitle: `${formatDateShort(monthBounds.startISO)} a ${formatDateShort(monthBounds.endISO)}`,
      weekDays: null,
    };
  }, [periodType, selectedDay, selectedWeekRef, selectedMonth]);

  const periodExpenses = useMemo(() => {
    return expenses.filter(
      (e) => e.date >= periodRange.startISO && e.date <= periodRange.endISO,
    );
  }, [expenses, periodRange]);

  const totalCents = useMemo(
    () => periodExpenses.reduce((sum, e) => sum + e.amountCents, 0),
    [periodExpenses],
  );

  const avgCents = useMemo(() => {
    if (periodExpenses.length === 0) return 0;
    return Math.round(totalCents / periodExpenses.length);
  }, [totalCents, periodExpenses.length]);

  const byCategory = useMemo(() => {
    const map = new Map<string, { name: string; color: string; cents: number; count: number }>();

    for (const exp of periodExpenses) {
      const key = exp.categoryId || exp.category.toLowerCase();
      const color =
        categoryColorMap.get(exp.categoryId) ||
        categoryColorMap.get(exp.category.toLowerCase()) ||
        '#20D66B';
      const existing = map.get(key);
      if (existing) {
        existing.cents += exp.amountCents;
        existing.count += 1;
      } else {
        map.set(key, {
          name: exp.category,
          color,
          cents: exp.amountCents,
          count: 1,
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => b.cents - a.cents);
  }, [periodExpenses, categoryColorMap]);

  const weeklyDayTotals = useMemo(() => {
    if (!periodRange.weekDays) return null;
    const sums = new Map<string, number>();
    for (const d of periodRange.weekDays) sums.set(d.iso, 0);
    for (const exp of periodExpenses) {
      if (sums.has(exp.date)) {
        sums.set(exp.date, (sums.get(exp.date) || 0) + exp.amountCents);
      }
    }
    const list = periodRange.weekDays.map((d) => ({
      ...d,
      cents: sums.get(d.iso) || 0,
      isToday: d.iso === todayISO,
    }));
    const maxCents = Math.max(...list.map((i) => i.cents), 1);
    return { list, maxCents };
  }, [periodRange.weekDays, periodExpenses, todayISO]);

  const handleNavigate = (direction: -1 | 1) => {
    if (periodType === 'daily') {
      setSelectedDay((prev) => shiftDateISO(prev, direction));
    } else if (periodType === 'weekly') {
      setSelectedWeekRef((prev) => shiftDateISO(prev, direction * 7));
    } else {
      setSelectedMonth((prev) => shiftYearMonth(prev, direction));
    }
  };

  const handleGoToCurrent = () => {
    setSelectedDay(getTodayISO());
    setSelectedWeekRef(getTodayISO());
    setSelectedMonth(getCurrentYearMonth());
  };

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto w-full space-y-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-28 bg-[#19251D] border border-[#294333] rounded-3xl animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto w-full space-y-6 screen-enter">
      {/* 4 Totais principais */}
      <section aria-label="Totais de gastos" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#19251D] border border-[#294333] rounded-3xl p-5">
          <p className="text-xs font-semibold text-[#9EC2AA]">Gastos de hoje</p>
          <p className="text-2xl font-bold text-[#F5FFF7] font-mono tabular-nums mt-2">
            {formatBRL(summaryTotals.todayCents)}
          </p>
          <p className="text-xs text-[#7DA48C] mt-1.5 font-mono tabular-nums">
            {formatDateShort(todayISO)}
          </p>
        </div>

        <div className="bg-[#19251D] border border-[#294333] rounded-3xl p-5">
          <p className="text-xs font-semibold text-[#9EC2AA]">Gastos da semana</p>
          <p className="text-2xl font-bold text-[#F5FFF7] font-mono tabular-nums mt-2">
            {formatBRL(summaryTotals.weekCents)}
          </p>
          <p className="text-xs text-[#7DA48C] mt-1.5 font-mono tabular-nums">
            {formatDateShort(currentWeekBounds.startISO).slice(0, 5)} a{' '}
            {formatDateShort(currentWeekBounds.endISO).slice(0, 5)} · Seg–Dom
          </p>
        </div>

        <div className="bg-[#19251D] border border-[#294333] rounded-3xl p-5">
          <p className="text-xs font-semibold text-[#9EC2AA]">Gastos do mês</p>
          <p className="text-2xl font-bold text-[#F5FFF7] font-mono tabular-nums mt-2">
            {formatBRL(summaryTotals.monthCents)}
          </p>
          <p className="text-xs text-[#7DA48C] mt-1.5">{currentMonthBounds.label}</p>
        </div>

        <div className="bg-[#19251D] border border-[#20D66B]/40 rounded-3xl p-5 shadow-[0_0_24px_rgba(101,255,145,0.08)]">
          <p className="text-xs font-semibold text-[#9EC2AA]">Total acumulado</p>
          <p className="text-2xl font-bold text-[#65FF91] font-mono tabular-nums mt-2">
            {formatBRL(summaryTotals.totalCents)}
          </p>
          <p className="text-xs text-[#7DA48C] mt-1.5 font-mono tabular-nums">
            {expenses.length} {expenses.length === 1 ? 'registro' : 'registros'}
          </p>
        </div>
      </section>

      {/* Comparativo entre períodos */}
      <section
        aria-label="Comparativo entre períodos"
        className="bg-[#19251D] border border-[#294333] rounded-3xl p-5 sm:p-6"
      >
        <div className="mb-4">
          <h2 className="text-base font-bold text-[#F5FFF7]">Comparativo entre períodos</h2>
          <p className="text-xs text-[#9EC2AA] mt-0.5">
            Diferença automática em relação ao período anterior
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ComparisonCard
            label="Diário (Hoje vs. Ontem)"
            currentLabel="Hoje"
            previousLabel="Ontem"
            currentCents={summaryTotals.todayCents}
            previousCents={summaryTotals.yesterdayCents}
          />
          <ComparisonCard
            label="Semanal (Seg a Dom)"
            currentLabel="Esta semana"
            previousLabel="Semana passada"
            currentCents={summaryTotals.weekCents}
            previousCents={summaryTotals.prevWeekCents}
          />
          <ComparisonCard
            label="Mensal"
            currentLabel="Este mês"
            previousLabel="Mês passado"
            currentCents={summaryTotals.monthCents}
            previousCents={summaryTotals.prevMonthCents}
          />
        </div>
      </section>

      {/* Explorador detalhado (Diária, Semanal, Mensal) e Gráficos por categoria */}
      <section className="bg-[#19251D] border border-[#294333] rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#294333]">
          <div>
            <h1 className="text-xl font-bold text-[#F5FFF7]">Detalhamento por período</h1>
            <p className="text-sm text-[#9EC2AA] mt-0.5">
              Gráficos por categoria e distribuição diária
            </p>
          </div>

          <div className="inline-flex items-center p-1 bg-[#101713] border border-[#294333] rounded-2xl self-start md:self-auto">
            {(
              [
                { id: 'daily', label: 'Diária' },
                { id: 'weekly', label: 'Semanal' },
                { id: 'monthly', label: 'Mensal' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriodType(opt.id)}
                className={`min-h-[40px] px-4 py-1.5 text-sm font-semibold rounded-xl transition-colors cursor-pointer whitespace-nowrap ${
                  periodType === opt.id
                    ? 'bg-[#20D66B]/20 text-[#65FF91]'
                    : 'text-[#9EC2AA] hover:text-[#F5FFF7]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Navegação do período */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-5 border-b border-[#294333]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleNavigate(-1)}
              aria-label="Período anterior"
              className="min-h-[44px] min-w-[44px] rounded-2xl border border-[#294333] bg-[#101713] hover:border-[#65FF91]/60 text-[#F5FFF7] inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <div className="px-2">
              <p className="text-base sm:text-lg font-bold text-[#F5FFF7]">{periodRange.title}</p>
              <p className="text-xs text-[#9EC2AA]">{periodRange.subtitle}</p>
            </div>

            <button
              type="button"
              onClick={() => handleNavigate(1)}
              aria-label="Próximo período"
              className="min-h-[44px] min-w-[44px] rounded-2xl border border-[#294333] bg-[#101713] hover:border-[#65FF91]/60 text-[#F5FFF7] inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {periodType === 'daily' && (
              <input
                type="date"
                value={selectedDay}
                onChange={(e) => e.target.value && setSelectedDay(e.target.value)}
                aria-label="Selecionar dia"
                className="min-h-[44px] px-3 py-2 rounded-2xl border border-[#294333] bg-[#101713] text-[#F5FFF7] text-sm font-mono tabular-nums focus:outline-none focus:border-[#65FF91]"
              />
            )}
            {periodType === 'weekly' && (
              <input
                type="date"
                value={selectedWeekRef}
                onChange={(e) => e.target.value && setSelectedWeekRef(e.target.value)}
                aria-label="Selecionar qualquer dia da semana"
                className="min-h-[44px] px-3 py-2 rounded-2xl border border-[#294333] bg-[#101713] text-[#F5FFF7] text-sm font-mono tabular-nums focus:outline-none focus:border-[#65FF91]"
              />
            )}
            {periodType === 'monthly' && (
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
                aria-label="Selecionar mês"
                className="min-h-[44px] px-3 py-2 rounded-2xl border border-[#294333] bg-[#101713] text-[#F5FFF7] text-sm font-mono tabular-nums focus:outline-none focus:border-[#65FF91]"
              />
            )}

            <button
              type="button"
              onClick={handleGoToCurrent}
              className="min-h-[44px] px-4 py-2 rounded-2xl border border-[#294333] bg-[#101713] hover:border-[#20D66B] text-[#D6F2DF] text-sm font-semibold cursor-pointer whitespace-nowrap transition-colors"
            >
              Período atual
            </button>
          </div>
        </div>

        {/* Totais do período selecionado */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-5">
          <div className="p-4 rounded-2xl bg-[#101713] border border-[#294333]">
            <p className="text-xs font-medium text-[#9EC2AA]">Total do período</p>
            <p className="text-2xl font-bold text-[#65FF91] font-mono tabular-nums mt-1">
              {formatBRL(totalCents)}
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-[#101713] border border-[#294333]">
            <p className="text-xs font-medium text-[#9EC2AA]">Lançamentos no período</p>
            <p className="text-2xl font-bold text-[#F5FFF7] font-mono tabular-nums mt-1">
              {periodExpenses.length}
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-[#101713] border border-[#294333]">
            <p className="text-xs font-medium text-[#9EC2AA]">Média por lançamento</p>
            <p className="text-2xl font-bold text-[#F5FFF7] font-mono tabular-nums mt-1">
              {formatBRL(avgCents)}
            </p>
          </div>
        </div>

        {/* Gráfico semanal Seg–Dom */}
        {weeklyDayTotals && (
          <div className="pt-2 pb-6 border-b border-[#294333] mb-6">
            <h2 className="text-sm font-semibold text-[#D6F2DF] mb-4">
              Gastos da semana (Segunda a Domingo)
            </h2>
            <div className="grid grid-cols-7 gap-2 items-end h-44">
              {weeklyDayTotals.list.map((day) => {
                const heightPct =
                  day.cents === 0
                    ? 4
                    : Math.max(10, Math.round((day.cents / weeklyDayTotals.maxCents) * 100));
                return (
                  <div key={day.iso} className="flex flex-col items-center h-full justify-end">
                    <span className="text-[11px] font-mono tabular-nums text-[#9EC2AA] mb-1.5 truncate max-w-full">
                      {day.cents > 0 ? `R$${Math.round(day.cents / 100)}` : '—'}
                    </span>
                    <div className="w-full flex-1 flex items-end justify-center">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className={`w-full max-w-[40px] rounded-t-xl transition-all duration-200 ${
                          day.cents === 0
                            ? 'bg-[#294333]/50'
                            : day.isToday
                              ? 'bg-[#65FF91] shadow-[0_0_16px_rgba(101,255,145,0.28)]'
                              : 'bg-[#20D66B]/75 hover:bg-[#20D66B]'
                        }`}
                        title={`${day.label} (${formatDateShort(day.iso)}): ${formatBRL(day.cents)}`}
                      />
                    </div>
                    <span
                      className={`mt-2 text-xs font-semibold ${
                        day.isToday ? 'text-[#65FF91]' : 'text-[#D6F2DF]'
                      }`}
                    >
                      {day.label}
                    </span>
                    <span className="text-[11px] text-[#7DA48C] tabular-nums">{day.dayNum}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Gráficos por categoria */}
        <div>
          <h2 className="text-sm font-semibold text-[#D6F2DF] mb-4">
            Gastos por categoria no período
          </h2>

          {byCategory.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-[#294333] rounded-2xl bg-[#101713]/50">
              <p className="text-sm font-medium text-[#9EC2AA]">
                Nenhum gasto registrado neste período.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {byCategory.map((cat) => {
                const pct = totalCents > 0 ? Math.round((cat.cents / totalCents) * 100) : 0;
                return (
                  <div key={cat.name}>
                    <div className="flex items-center justify-between gap-2 text-sm mb-1.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-3 h-3 rounded-xs shrink-0"
                          style={{ backgroundColor: cat.color }}
                          aria-hidden="true"
                        />
                        <span className="font-semibold text-[#F5FFF7] truncate">{cat.name}</span>
                        <span className="text-xs text-[#7DA48C] shrink-0">
                          · {cat.count} {cat.count === 1 ? 'gasto' : 'gastos'}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                        <span className="font-bold text-[#F5FFF7]">{formatBRL(cat.cents)}</span>
                        <span className="text-xs text-[#65FF91] font-semibold w-10 text-right">
                          {pct}%
                        </span>
                      </div>
                    </div>
                    <div className="w-full h-2.5 bg-[#101713] border border-[#294333]/60 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.max(3, pct)}%`,
                          backgroundColor: cat.color,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
