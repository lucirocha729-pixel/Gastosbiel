import { useEffect, useMemo, useState } from 'react';
import { BarChart3, FolderCog, PlusCircle, ReceiptText } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExpenseForm } from './components/ExpenseForm';
import { HistorySection } from './components/HistorySection';
import { ManageCatalogView } from './components/ManageCatalogView';
import { ReportsView } from './components/ReportsView';
import {
  ensureInitialCategories,
  subscribeCategories,
  subscribeExpenses,
  subscribeItems,
  testConnection,
} from './firebase';
import type { Category, Expense, QuickItem, ViewTab } from './types';
import { getTodayISO, getWeekBounds } from './utils/format';

function ExpenseTrackerApp() {
  // TELA 1 (CADASTRAR) abre diretamente ao iniciar o aplicativo
  const [activeTab, setActiveTab] = useState<ViewTab>('cadastrar');
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [quickItems, setQuickItems] = useState<QuickItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let unsubExpenses: (() => void) | null = null;
    let unsubCategories: (() => void) | null = null;
    let unsubItems: (() => void) | null = null;

    async function init() {
      const online = await testConnection();
      if (!online && active) {
        setSyncError('Não foi possível conectar ao Firebase Firestore. Verifique sua internet.');
        setIsLoading(false);
        return;
      }

      try {
        await ensureInitialCategories();
      } catch (err) {
        if (active) {
          setSyncError(
            err instanceof Error ? err.message : 'Erro ao inicializar categorias padrão.',
          );
        }
      }

      if (!active) return;

      let loadedExpenses = false;
      let loadedCategories = false;
      const checkDone = () => {
        if (loadedExpenses && loadedCategories && active) {
          setIsLoading(false);
        }
      };

      unsubExpenses = subscribeExpenses(
        (list) => {
          if (!active) return;
          setExpenses(list);
          loadedExpenses = true;
          checkDone();
        },
        (err) => {
          if (!active) return;
          setSyncError(err.message);
          setIsLoading(false);
        },
      );

      unsubCategories = subscribeCategories(
        (list) => {
          if (!active) return;
          setCategories(list);
          loadedCategories = true;
          checkDone();
        },
        (err) => {
          if (!active) return;
          setSyncError(err.message);
          setIsLoading(false);
        },
      );

      unsubItems = subscribeItems(
        (list) => {
          if (!active) return;
          setQuickItems(list);
        },
        (err) => {
          if (!active) return;
          setSyncError(err.message);
        },
      );
    }

    init();

    return () => {
      active = false;
      unsubExpenses?.();
      unsubCategories?.();
      unsubItems?.();
    };
  }, []);

  const todayISO = getTodayISO();
  const weekBounds = useMemo(() => getWeekBounds(todayISO), [todayISO]);

  const { todayTotalCents, weekTotalCents } = useMemo(() => {
    let todaySum = 0;
    let weekSum = 0;
    for (const exp of expenses) {
      if (exp.date === todayISO) todaySum += exp.amountCents;
      if (exp.date >= weekBounds.startISO && exp.date <= weekBounds.endISO) {
        weekSum += exp.amountCents;
      }
    }
    return { todayTotalCents: todaySum, weekTotalCents: weekSum };
  }, [expenses, todayISO, weekBounds]);

  const handleSelectTab = (tab: ViewTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#101713] text-[#F5FFF7] flex flex-col pb-24">
      {/* Cabeçalho minimalista e limpo */}
      <header className="sticky top-0 z-30 bg-[#101713]/92 backdrop-blur-md border-b border-[#294333]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <a
            href="#cadastrar"
            onClick={(e) => {
              e.preventDefault();
              handleSelectTab('cadastrar');
            }}
            className="text-sm sm:text-base font-extrabold tracking-tight text-[#F5FFF7] whitespace-nowrap shrink-0"
          >
            CONTROLE DE GASTOS DO GABRIEL
          </a>
        </div>
      </header>

      {/* Conteúdo das 4 telas independentes */}
      <main className="flex-1 w-full px-4 sm:px-6 py-6 sm:py-8">
        {syncError && (
          <div
            role="alert"
            className="max-w-2xl mx-auto mb-6 bg-rose-500/10 border border-rose-500/30 rounded-2xl p-4 text-sm text-rose-300"
          >
            <p className="font-semibold">Erro de sincronização com o Firestore</p>
            <p className="mt-1 break-words">{syncError}</p>
          </div>
        )}

        {activeTab === 'cadastrar' && (
          <ExpenseForm
            categories={categories}
            quickItems={quickItems}
            todayTotalCents={todayTotalCents}
            weekTotalCents={weekTotalCents}
            isLoadingCategories={isLoading && categories.length === 0}
          />
        )}

        {activeTab === 'historico' && (
          <HistorySection
            expenses={expenses}
            categories={categories}
            isLoading={isLoading}
          />
        )}

        {activeTab === 'relatorios' && (
          <ReportsView
            expenses={expenses}
            categories={categories}
            isLoading={isLoading}
          />
        )}

        {activeTab === 'cadastros' && (
          <ManageCatalogView categories={categories} quickItems={quickItems} />
        )}
      </main>

      {/* Rodapé discreto */}
      <footer className="max-w-4xl w-full mx-auto px-4 sm:px-6 pt-2 pb-4 text-center">
        <p className="text-[11px] text-[#7DA48C]">
          Acesso direto sem login (leitura e gravação pública no Firestore): qualquer pessoa com este endereço pode visualizar, cadastrar, editar e excluir dados.
        </p>
      </footer>

      {/* Menu inferior fixo, elegante e arredondado com 4 opções */}
      <nav
        aria-label="Navegação principal"
        className="fixed bottom-3 left-3 right-3 sm:left-1/2 sm:-translate-x-1/2 sm:w-full sm:max-w-lg z-40 h-16 px-1.5 bg-[#19251D]/95 backdrop-blur-md border border-[#294333] rounded-2xl shadow-[0_12px_32px_rgba(0,0,0,0.55)] grid grid-cols-4 items-center gap-1"
      >
        {(
          [
            { id: 'cadastrar', label: 'CADASTRAR', Icon: PlusCircle },
            { id: 'historico', label: 'HISTÓRICO', Icon: ReceiptText },
            { id: 'relatorios', label: 'RELATÓRIOS', Icon: BarChart3 },
            { id: 'cadastros', label: 'CADASTROS', Icon: FolderCog },
          ] as const
        ).map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleSelectTab(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`h-12 rounded-xl flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#20D66B]/15 text-[#65FF91] shadow-[0_0_16px_rgba(101,255,145,0.12)]'
                  : 'text-[#9EC2AA] hover:text-[#F5FFF7]'
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span className="text-[10px] font-bold tracking-wide whitespace-nowrap">
                {label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ExpenseTrackerApp />
    </ErrorBoundary>
  );
}
