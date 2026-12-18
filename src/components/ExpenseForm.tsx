import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, PlusCircle } from 'lucide-react';
import { createExpense } from '../firebase';
import type { Category, QuickItem } from '../types';
import { formatBRL, getTodayISO, parseBRLToCents } from '../utils/format';

interface ExpenseFormProps {
  categories: Category[];
  quickItems?: QuickItem[];
  todayTotalCents: number;
  weekTotalCents: number;
  isLoadingCategories: boolean;
}

export function ExpenseForm({
  categories,
  todayTotalCents,
  weekTotalCents,
  isLoadingCategories,
}: ExpenseFormProps) {
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [amountText, setAmountText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [savedNotice, setSavedNotice] = useState<{
    category: string;
    amountCents: number;
  } | null>(null);

  const amountInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (categories.length > 0 && !categories.some((c) => c.id === selectedCategoryId)) {
      setSelectedCategoryId(categories[0].id);
    }
  }, [categories, selectedCategoryId]);

  const handleSelectCategory = (categoryId: string) => {
    setSelectedCategoryId(categoryId);
    setErrorMsg('');
    amountInputRef.current?.focus();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSavedNotice(null);

    const categoryObj = categories.find((c) => c.id === selectedCategoryId) || categories[0];
    if (!categoryObj) {
      setErrorMsg('Cadastre ao menos uma categoria na aba Cadastros.');
      return;
    }

    const amountCents = parseBRLToCents(amountText);
    if (amountCents <= 0) {
      setErrorMsg('Digite um valor válido em reais.');
      amountInputRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      await createExpense({
        description: categoryObj.name,
        amountCents,
        categoryId: categoryObj.id,
        category: categoryObj.name,
        date: getTodayISO(),
        notes: '',
      });
      setAmountText('');
      setSavedNotice({ category: categoryObj.name, amountCents });
      window.setTimeout(() => setSavedNotice(null), 3500);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Não foi possível cadastrar o gasto. Tente novamente.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto w-full screen-enter">
      <section
        aria-label="Cadastrar gasto"
        className="bg-[#19251D] border border-[#294333] rounded-3xl p-5 sm:p-7 shadow-[0_12px_36px_rgba(0,0,0,0.35)]"
      >
        <div className="pb-4 mb-5 border-b border-[#294333]">
          <h1 className="text-xl sm:text-2xl font-bold text-[#F5FFF7] tracking-tight">
            Cadastrar gasto
          </h1>
          <p className="text-sm text-[#9EC2AA] mt-1">
            Toque na categoria, digite o valor e cadastre
          </p>
        </div>

        {savedNotice && (
          <div
            role="status"
            className="mb-5 p-4 rounded-2xl bg-[#20D66B]/15 border border-[#65FF91]/40 text-[#F5FFF7]"
          >
            <div className="flex items-center gap-2.5 text-sm font-bold text-[#65FF91]">
              <Check className="w-5 h-5 shrink-0" />
              <span>
                {savedNotice.category} · {formatBRL(savedNotice.amountCents)} cadastrado
              </span>
            </div>
            <p className="text-xs text-[#C6E6D0] mt-1 font-mono tabular-nums">
              Hoje: {formatBRL(todayTotalCents)} · Semana: {formatBRL(weekTotalCents)}
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* 1. CATEGORIA */}
          <div>
            <span className="block text-sm font-bold text-[#D6F2DF] mb-3">
              1. Categoria
            </span>

            {isLoadingCategories ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[0, 1, 2, 3, 4, 5].map((idx) => (
                  <div
                    key={idx}
                    className="h-[68px] rounded-2xl bg-[#101713] border border-[#294333] animate-pulse"
                  />
                ))}
              </div>
            ) : categories.length === 0 ? (
              <p className="text-sm text-[#9EC2AA]">
                Nenhuma categoria disponível. Adicione em Cadastros.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {categories.map((cat) => {
                  const isSelected = cat.id === selectedCategoryId;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleSelectCategory(cat.id)}
                      aria-pressed={isSelected}
                      className={`min-h-[68px] p-3.5 rounded-2xl border text-left flex flex-col justify-between gap-2 transition-all cursor-pointer active:scale-[0.98] ${
                        isSelected
                          ? 'bg-[#20D66B]/18 border-[#65FF91] text-[#F5FFF7] shadow-[0_0_20px_rgba(101,255,145,0.16)]'
                          : 'bg-[#101713] border-[#294333] text-[#B8D7C2] hover:border-[#3E644C] hover:text-[#F5FFF7]'
                      }`}
                    >
                      <div className="w-full flex items-center justify-between gap-2">
                        <span
                          className="w-3 h-3 rounded-xs shrink-0"
                          style={{ backgroundColor: cat.color }}
                          aria-hidden="true"
                        />
                        {isSelected && (
                          <Check className="w-4 h-4 text-[#65FF91] shrink-0" aria-hidden="true" />
                        )}
                      </div>
                      <span className="text-sm font-bold leading-tight break-words w-full">
                        {cat.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 2. VALOR */}
          <div>
            <label
              htmlFor="expense-amount"
              className="block text-sm font-bold text-[#D6F2DF] mb-2.5"
            >
              2. Valor
            </label>
            <div className="relative">
              <span className="absolute left-5 top-1/2 -translate-y-1/2 text-lg font-extrabold text-[#20D66B] select-none">
                R$
              </span>
              <input
                ref={amountInputRef}
                id="expense-amount"
                type="text"
                inputMode="decimal"
                value={amountText}
                onChange={(e) => setAmountText(e.target.value)}
                placeholder="0,00"
                className="w-full min-h-[60px] pl-14 pr-5 py-3 rounded-2xl border border-[#294333] bg-[#101713] text-[#65FF91] placeholder:text-[#4F6B59] text-2xl font-bold font-mono tabular-nums focus:outline-none focus:border-[#65FF91] focus:ring-2 focus:ring-[#65FF91]/20 transition-all"
                required
              />
            </div>
          </div>

          {errorMsg && (
            <p role="alert" className="text-sm font-semibold text-rose-400">
              {errorMsg}
            </p>
          )}

          {/* BOTÃO CADASTRAR GASTO */}
          <button
            type="submit"
            disabled={isSubmitting || categories.length === 0}
            className="w-full min-h-[58px] px-6 py-4 rounded-2xl bg-[#20D66B] hover:bg-[#65FF91] disabled:bg-[#294333] disabled:text-[#668572] text-[#09140D] font-extrabold text-base tracking-wide inline-flex items-center justify-center gap-2.5 shadow-[0_0_24px_rgba(101,255,145,0.22)] active:scale-[0.99] transition-all cursor-pointer whitespace-nowrap"
          >
            <PlusCircle className="w-5 h-5 shrink-0" />
            {isSubmitting ? 'CADASTRANDO...' : 'CADASTRAR GASTO'}
          </button>
        </form>
      </section>
    </div>
  );
}
