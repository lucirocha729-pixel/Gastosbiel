import { useMemo, useState, type FormEvent } from 'react';
import { Pencil, Search, Trash2, X } from 'lucide-react';
import { deleteExpense, updateExpense } from '../firebase';
import type { Category, Expense } from '../types';
import {
  centsToInputString,
  formatBRL,
  formatDateGroupHeader,
  getCurrentYearMonth,
  getMonthBounds,
  getTodayISO,
  getWeekBounds,
  parseBRLToCents,
} from '../utils/format';

interface HistorySectionProps {
  expenses: Expense[];
  categories: Category[];
  isLoading: boolean;
}

type PeriodFilter = 'all' | 'today' | 'week' | 'month';

export function HistorySection({ expenses, categories, isLoading }: HistorySectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('all');
  const [specificDateFilter, setSpecificDateFilter] = useState('');

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [editDesc, setEditDesc] = useState('');
  const [editAmountText, setEditAmountText] = useState('');
  const [editCategoryId, setEditCategoryId] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState('');

  const todayISO = getTodayISO();
  const weekBounds = useMemo(() => getWeekBounds(todayISO), [todayISO]);
  const monthBounds = useMemo(() => getMonthBounds(getCurrentYearMonth()), []);

  const categoryColorMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) {
      map.set(c.id, c.color);
      map.set(c.name.toLowerCase(), c.color);
    }
    return map;
  }, [categories]);

  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return expenses.filter((exp) => {
      if (q) {
        const matchDesc = exp.description.toLowerCase().includes(q);
        const matchNotes = exp.notes.toLowerCase().includes(q);
        const matchCat = exp.category.toLowerCase().includes(q);
        if (!matchDesc && !matchNotes && !matchCat) return false;
      }

      if (categoryFilter !== 'all') {
        if (exp.categoryId !== categoryFilter && exp.category !== categoryFilter) {
          return false;
        }
      }

      if (specificDateFilter) {
        if (exp.date !== specificDateFilter) return false;
      } else if (periodFilter === 'today') {
        if (exp.date !== todayISO) return false;
      } else if (periodFilter === 'week') {
        if (exp.date < weekBounds.startISO || exp.date > weekBounds.endISO) return false;
      } else if (periodFilter === 'month') {
        if (exp.date < monthBounds.startISO || exp.date > monthBounds.endISO) return false;
      }

      return true;
    });
  }, [
    expenses,
    searchQuery,
    categoryFilter,
    periodFilter,
    specificDateFilter,
    todayISO,
    weekBounds,
    monthBounds,
  ]);

  const filteredTotalCents = useMemo(
    () => filteredExpenses.reduce((acc, e) => acc + e.amountCents, 0),
    [filteredExpenses],
  );

  const groupedByDate = useMemo(() => {
    const groups: { date: string; subtotalCents: number; items: Expense[] }[] = [];
    const map = new Map<string, { date: string; subtotalCents: number; items: Expense[] }>();

    for (const exp of filteredExpenses) {
      let group = map.get(exp.date);
      if (!group) {
        group = { date: exp.date, subtotalCents: 0, items: [] };
        map.set(exp.date, group);
        groups.push(group);
      }
      group.subtotalCents += exp.amountCents;
      group.items.push(exp);
    }
    return groups;
  }, [filteredExpenses]);

  const openEditModal = (exp: Expense) => {
    setEditingExpense(exp);
    setEditDesc(exp.description);
    setEditAmountText(centsToInputString(exp.amountCents));
    const matchedCat =
      categories.find((c) => c.id === exp.categoryId) ||
      categories.find((c) => c.name.toLowerCase() === exp.category.toLowerCase());
    setEditCategoryId(matchedCat ? matchedCat.id : exp.categoryId);
    setEditDate(exp.date);
    setEditNotes(exp.notes);
    setEditError('');
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingExpense) return;
    setEditError('');

    const trimmedDesc = editDesc.trim();
    if (!trimmedDesc) {
      setEditError('Informe a descrição do gasto.');
      return;
    }

    const amountCents = parseBRLToCents(editAmountText);
    if (amountCents <= 0) {
      setEditError('Informe um valor válido maior que zero.');
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(editDate)) {
      setEditError('Informe uma data válida.');
      return;
    }

    const catObj = categories.find((c) => c.id === editCategoryId);
    const categoryId = catObj ? catObj.id : editingExpense.categoryId;
    const categoryName = catObj ? catObj.name : editingExpense.category;

    setEditSaving(true);
    try {
      await updateExpense(editingExpense.id, {
        description: trimmedDesc,
        amountCents,
        categoryId,
        category: categoryName,
        date: editDate,
        notes: editNotes.trim(),
      });
      setEditingExpense(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Erro ao atualizar lançamento.');
    } finally {
      setEditSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await deleteExpense(id);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    categoryFilter !== 'all' ||
    periodFilter !== 'all' ||
    specificDateFilter !== '';

  const clearFilters = () => {
    setSearchQuery('');
    setCategoryFilter('all');
    setPeriodFilter('all');
    setSpecificDateFilter('');
  };

  return (
    <div className="max-w-4xl mx-auto w-full screen-enter">
      <section
        aria-label="Histórico de gastos"
        className="bg-[#19251D] border border-[#294333] rounded-3xl p-5 sm:p-6 shadow-[0_12px_36px_rgba(0,0,0,0.35)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5 pb-4 border-b border-[#294333]">
          <div>
            <h1 className="text-xl font-bold text-[#F5FFF7]">Histórico de gastos</h1>
            <p className="text-sm text-[#9EC2AA] mt-0.5">
              <span className="font-mono tabular-nums text-[#F5FFF7]">
                {filteredExpenses.length}{' '}
                {filteredExpenses.length === 1 ? 'registro' : 'registros'}
              </span>
              <span aria-hidden="true"> · </span>
              <span className="font-mono tabular-nums font-bold text-[#65FF91]">
                {formatBRL(filteredTotalCents)}
              </span>
            </p>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#294333] bg-[#101713] text-xs font-semibold text-[#9EC2AA] hover:text-[#F5FFF7] hover:border-[#3E644C] transition-colors cursor-pointer"
            >
              Limpar filtros
            </button>
          )}
        </div>

        {/* Pesquisa e filtros */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 mb-6">
          <div className="lg:col-span-4 relative">
            <Search
              className="w-4 h-4 text-[#7DA48C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Pesquisar gasto ou observação..."
              aria-label="Pesquisar gastos"
              className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-2xl border border-[#294333] bg-[#101713] text-sm text-[#F5FFF7] placeholder:text-[#668572] focus:outline-none focus:border-[#65FF91] focus:ring-2 focus:ring-[#65FF91]/20"
            />
          </div>

          <div className="lg:col-span-3">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filtrar por categoria"
              className="w-full min-h-[46px] px-3.5 py-2 rounded-2xl border border-[#294333] bg-[#101713] text-sm text-[#F5FFF7] focus:outline-none focus:border-[#65FF91] focus:ring-2 focus:ring-[#65FF91]/20"
            >
              <option value="all">Todas as categorias</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3 flex items-center gap-1 p-1 bg-[#101713] border border-[#294333] rounded-2xl overflow-x-auto">
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'today', label: 'Hoje' },
                { id: 'week', label: 'Semana' },
                { id: 'month', label: 'Mês' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setPeriodFilter(tab.id);
                  setSpecificDateFilter('');
                }}
                className={`flex-1 min-h-[36px] px-2.5 py-1.5 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  periodFilter === tab.id && !specificDateFilter
                    ? 'bg-[#20D66B]/20 text-[#65FF91]'
                    : 'text-[#9EC2AA] hover:text-[#F5FFF7]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="lg:col-span-2">
            <input
              type="date"
              value={specificDateFilter}
              onChange={(e) => setSpecificDateFilter(e.target.value)}
              aria-label="Filtrar por data específica"
              className="w-full min-h-[46px] px-3 py-2 rounded-2xl border border-[#294333] bg-[#101713] text-sm font-mono tabular-nums text-[#F5FFF7] focus:outline-none focus:border-[#65FF91] focus:ring-2 focus:ring-[#65FF91]/20"
            />
          </div>
        </div>

        {/* Lista organizada por data */}
        {isLoading ? (
          <div className="space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-16 bg-[#101713] border border-[#294333] rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : groupedByDate.length === 0 ? (
          <div className="py-12 px-4 text-center border border-dashed border-[#294333] rounded-2xl bg-[#101713]/60">
            <p className="text-base font-semibold text-[#F5FFF7]">
              {hasActiveFilters
                ? 'Nenhum gasto encontrado com esses filtros'
                : 'Nenhum gasto cadastrado ainda'}
            </p>
            <p className="text-sm text-[#9EC2AA] mt-1">
              {hasActiveFilters
                ? 'Ajuste a pesquisa, categoria ou período selecionado.'
                : 'Use a aba Cadastrar para salvar seu primeiro lançamento.'}
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {groupedByDate.map((group) => (
              <div key={group.date}>
                <div className="flex items-center justify-between py-2.5 border-b border-[#294333]">
                  <h2 className="text-sm font-bold text-[#D6F2DF]">
                    {formatDateGroupHeader(group.date)}
                  </h2>
                  <span className="text-sm font-mono tabular-nums font-bold text-[#65FF91]">
                    {formatBRL(group.subtotalCents)}
                  </span>
                </div>

                <ul className="divide-y divide-[#294333]/60">
                  {group.items.map((exp) => {
                    const catColor =
                      categoryColorMap.get(exp.categoryId) ||
                      categoryColorMap.get(exp.category.toLowerCase()) ||
                      '#20D66B';
                    const isConfirming = confirmDeleteId === exp.id;

                    return (
                      <li
                        key={exp.id}
                        className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-xs mt-1.5 shrink-0"
                            style={{ backgroundColor: catColor }}
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <p className="text-sm sm:text-base font-semibold text-[#F5FFF7] break-words">
                              {exp.description}
                            </p>
                            <p className="text-xs sm:text-sm text-[#9EC2AA] mt-0.5 break-words">
                              <span>{exp.category}</span>
                              {exp.notes && (
                                <>
                                  <span aria-hidden="true"> · </span>
                                  <span>{exp.notes}</span>
                                </>
                              )}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pl-5 sm:pl-0">
                          <span className="text-base font-bold font-mono tabular-nums text-[#F5FFF7]">
                            {formatBRL(exp.amountCents)}
                          </span>

                          {isConfirming ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={deletingId === exp.id}
                                onClick={() => handleDelete(exp.id)}
                                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                              >
                                {deletingId === exp.id ? 'Excluindo...' : 'Confirmar'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#294333] bg-[#101713] text-[#D6F2DF] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditModal(exp)}
                                aria-label={`Editar ${exp.description}`}
                                className="min-h-[42px] min-w-[42px] px-2.5 py-1.5 rounded-xl text-[#9EC2AA] hover:text-[#65FF91] hover:bg-[#101713] inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer"
                              >
                                <Pencil className="w-4 h-4" />
                                <span className="hidden md:inline">Editar</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(exp.id)}
                                aria-label={`Excluir ${exp.description}`}
                                className="min-h-[42px] min-w-[42px] px-2.5 py-1.5 rounded-xl text-[#9EC2AA] hover:text-rose-400 hover:bg-rose-500/10 inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                                <span className="hidden md:inline">Excluir</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}

        {/* Modal de edição */}
        {editingExpense && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-expense-title"
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <div className="bg-[#19251D] w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-[#294333] p-5 sm:p-6 max-h-[90vh] overflow-y-auto shadow-2xl">
              <div className="flex items-center justify-between gap-4 pb-4 mb-4 border-b border-[#294333]">
                <h2 id="edit-expense-title" className="text-lg font-bold text-[#F5FFF7]">
                  Editar lançamento
                </h2>
                <button
                  type="button"
                  onClick={() => setEditingExpense(null)}
                  aria-label="Fechar janela de edição"
                  className="min-h-[42px] min-w-[42px] rounded-xl text-[#9EC2AA] hover:text-[#F5FFF7] hover:bg-[#101713] inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveEdit} className="space-y-4">
                <div>
                  <label htmlFor="edit-desc" className="block text-sm font-semibold text-[#D6F2DF] mb-1.5">
                    Descrição do gasto
                  </label>
                  <input
                    id="edit-desc"
                    type="text"
                    maxLength={120}
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl border border-[#294333] bg-[#101713] text-[#F5FFF7] text-base focus:outline-none focus:border-[#65FF91]"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="edit-amount" className="block text-sm font-semibold text-[#D6F2DF] mb-1.5">
                      Valor (R$)
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-[#20D66B]">
                        R$
                      </span>
                      <input
                        id="edit-amount"
                        type="text"
                        inputMode="decimal"
                        value={editAmountText}
                        onChange={(e) => setEditAmountText(e.target.value)}
                        className="w-full min-h-[48px] pl-11 pr-4 py-2.5 rounded-2xl border border-[#294333] bg-[#101713] text-[#65FF91] text-base font-bold font-mono tabular-nums focus:outline-none focus:border-[#65FF91]"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="edit-date" className="block text-sm font-semibold text-[#D6F2DF] mb-1.5">
                      Data
                    </label>
                    <input
                      id="edit-date"
                      type="date"
                      value={editDate}
                      onChange={(e) => setEditDate(e.target.value)}
                      className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl border border-[#294333] bg-[#101713] text-[#F5FFF7] text-base font-mono tabular-nums focus:outline-none focus:border-[#65FF91]"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="edit-category" className="block text-sm font-semibold text-[#D6F2DF] mb-1.5">
                    Categoria
                  </label>
                  <select
                    id="edit-category"
                    value={editCategoryId}
                    onChange={(e) => setEditCategoryId(e.target.value)}
                    className="w-full min-h-[48px] px-3.5 py-2.5 rounded-2xl border border-[#294333] bg-[#101713] text-[#F5FFF7] text-base focus:outline-none focus:border-[#65FF91]"
                  >
                    {!categories.some((c) => c.id === editCategoryId) && (
                      <option value={editCategoryId}>{editingExpense.category} (atual)</option>
                    )}
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="edit-notes" className="block text-sm font-semibold text-[#D6F2DF] mb-1.5">
                    Observação opcional
                  </label>
                  <input
                    id="edit-notes"
                    type="text"
                    maxLength={300}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl border border-[#294333] bg-[#101713] text-[#F5FFF7] text-sm focus:outline-none focus:border-[#65FF91]"
                  />
                </div>

                {editError && (
                  <p role="alert" className="text-sm font-semibold text-rose-400">
                    {editError}
                  </p>
                )}

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingExpense(null)}
                    className="min-h-[48px] px-4 py-2.5 rounded-2xl border border-[#294333] bg-[#101713] text-[#D6F2DF] text-sm font-semibold cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={editSaving}
                    className="min-h-[48px] px-6 py-2.5 rounded-2xl bg-[#20D66B] hover:bg-[#65FF91] disabled:bg-[#294333] text-[#09140D] text-sm font-extrabold cursor-pointer"
                  >
                    {editSaving ? 'Salvando...' : 'Salvar alterações'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
