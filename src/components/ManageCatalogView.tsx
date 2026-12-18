import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  CATEGORY_COLOR_PALETTE,
  createCategory,
  createQuickItem,
  deleteCategory,
  deleteQuickItem,
  updateCategory,
  updateQuickItem,
} from '../firebase';
import type { Category, QuickItem } from '../types';
import { centsToInputString, formatBRL, parseBRLToCents } from '../utils/format';

interface ManageCatalogViewProps {
  categories: Category[];
  quickItems: QuickItem[];
}

type CatalogSection = 'categories' | 'items' | 'descriptions';

export function ManageCatalogView({ categories, quickItems }: ManageCatalogViewProps) {
  const [section, setSection] = useState<CatalogSection>('categories');

  // Categorias
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState(CATEGORY_COLOR_PALETTE[0]);
  const [catSaving, setCatSaving] = useState(false);
  const [catError, setCatError] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatName, setEditCatName] = useState('');
  const [editCatColor, setEditCatColor] = useState(CATEGORY_COLOR_PALETTE[0]);
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<string | null>(null);

  // Itens (com valor padrão)
  const [newItemName, setNewItemName] = useState('');
  const [newItemCategoryId, setNewItemCategoryId] = useState('');
  const [newItemAmount, setNewItemAmount] = useState('');
  const [itemSaving, setItemSaving] = useState(false);
  const [itemError, setItemError] = useState('');
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editItemName, setEditItemName] = useState('');
  const [editItemCategoryId, setEditItemCategoryId] = useState('');
  const [editItemAmount, setEditItemAmount] = useState('');
  const [confirmDeleteItemId, setConfirmDeleteItemId] = useState<string | null>(null);

  // Descrições padrão (defaultAmountCents = 0)
  const [newDescText, setNewDescText] = useState('');
  const [newDescCategoryId, setNewDescCategoryId] = useState('');
  const [descSaving, setDescSaving] = useState(false);
  const [descError, setDescError] = useState('');
  const [editingDescId, setEditingDescId] = useState<string | null>(null);
  const [editDescText, setEditDescText] = useState('');
  const [editDescCategoryId, setEditDescCategoryId] = useState('');
  const [confirmDeleteDescId, setConfirmDeleteDescId] = useState<string | null>(null);

  useEffect(() => {
    if (categories.length > 0) {
      if (!categories.some((c) => c.id === newItemCategoryId)) {
        setNewItemCategoryId(categories[0].id);
      }
      if (!categories.some((c) => c.id === newDescCategoryId)) {
        setNewDescCategoryId(categories[0].id);
      }
    }
  }, [categories, newItemCategoryId, newDescCategoryId]);

  const { presetItems, presetDescriptions } = useMemo(() => {
    const itemsList: QuickItem[] = [];
    const descList: QuickItem[] = [];
    for (const entry of quickItems) {
      if (entry.defaultAmountCents > 0) {
        itemsList.push(entry);
      } else {
        descList.push(entry);
      }
    }
    return { presetItems: itemsList, presetDescriptions: descList };
  }, [quickItems]);

  // Handlers de Categorias
  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    setCatError('');
    const trimmed = newCatName.trim();
    if (!trimmed) {
      setCatError('Digite o nome da categoria.');
      return;
    }
    if (categories.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) {
      setCatError('Já existe uma categoria com este nome.');
      return;
    }
    setCatSaving(true);
    try {
      await createCategory({ name: trimmed, color: newCatColor });
      setNewCatName('');
    } catch (err) {
      setCatError(err instanceof Error ? err.message : 'Erro ao criar categoria.');
    } finally {
      setCatSaving(false);
    }
  };

  const startEditCategory = (cat: Category) => {
    setEditingCatId(cat.id);
    setEditCatName(cat.name);
    setEditCatColor(cat.color);
    setConfirmDeleteCatId(null);
  };

  const handleSaveCategoryEdit = async (id: string) => {
    const trimmed = editCatName.trim();
    if (!trimmed) return;
    await updateCategory(id, { name: trimmed, color: editCatColor });
    setEditingCatId(null);
  };

  const handleDeleteCategory = async (id: string) => {
    await deleteCategory(id);
    setConfirmDeleteCatId(null);
  };

  // Handlers de Itens
  const handleAddItem = async (e: FormEvent) => {
    e.preventDefault();
    setItemError('');
    const trimmed = newItemName.trim();
    if (!trimmed) {
      setItemError('Digite o nome do item.');
      return;
    }
    const amountCents = parseBRLToCents(newItemAmount);
    if (amountCents <= 0) {
      setItemError('Informe um valor padrão em reais para o item (ou cadastre em Descrições padrão).');
      return;
    }
    const cat = categories.find((c) => c.id === newItemCategoryId) || categories[0];
    if (!cat) {
      setItemError('Cadastre ao menos uma categoria primeiro.');
      return;
    }
    setItemSaving(true);
    try {
      await createQuickItem({
        name: trimmed,
        categoryId: cat.id,
        category: cat.name,
        defaultAmountCents: amountCents,
      });
      setNewItemName('');
      setNewItemAmount('');
    } catch (err) {
      setItemError(err instanceof Error ? err.message : 'Erro ao cadastrar item.');
    } finally {
      setItemSaving(false);
    }
  };

  const startEditItem = (item: QuickItem) => {
    setEditingItemId(item.id);
    setEditItemName(item.name);
    const matchedCat =
      categories.find((c) => c.id === item.categoryId) ||
      categories.find((c) => c.name.toLowerCase() === item.category.toLowerCase());
    setEditItemCategoryId(matchedCat ? matchedCat.id : categories[0]?.id || '');
    setEditItemAmount(
      item.defaultAmountCents > 0 ? centsToInputString(item.defaultAmountCents) : '',
    );
    setConfirmDeleteItemId(null);
  };

  const handleSaveItemEdit = async (id: string) => {
    const trimmed = editItemName.trim();
    if (!trimmed) return;
    const cat = categories.find((c) => c.id === editItemCategoryId) || categories[0];
    if (!cat) return;
    const amountCents = parseBRLToCents(editItemAmount);
    if (amountCents <= 0) return;
    await updateQuickItem(id, {
      name: trimmed,
      categoryId: cat.id,
      category: cat.name,
      defaultAmountCents: amountCents,
    });
    setEditingItemId(null);
  };

  const handleDeleteItem = async (id: string) => {
    await deleteQuickItem(id);
    setConfirmDeleteItemId(null);
  };

  // Handlers de Descrições padrão
  const handleAddDescription = async (e: FormEvent) => {
    e.preventDefault();
    setDescError('');
    const trimmed = newDescText.trim();
    if (!trimmed) {
      setDescError('Digite a descrição padrão.');
      return;
    }
    const cat = categories.find((c) => c.id === newDescCategoryId) || categories[0];
    if (!cat) {
      setDescError('Cadastre ao menos uma categoria primeiro.');
      return;
    }
    setDescSaving(true);
    try {
      await createQuickItem({
        name: trimmed,
        categoryId: cat.id,
        category: cat.name,
        defaultAmountCents: 0,
      });
      setNewDescText('');
    } catch (err) {
      setDescError(err instanceof Error ? err.message : 'Erro ao cadastrar descrição padrão.');
    } finally {
      setDescSaving(false);
    }
  };

  const startEditDescription = (item: QuickItem) => {
    setEditingDescId(item.id);
    setEditDescText(item.name);
    const matchedCat =
      categories.find((c) => c.id === item.categoryId) ||
      categories.find((c) => c.name.toLowerCase() === item.category.toLowerCase());
    setEditDescCategoryId(matchedCat ? matchedCat.id : categories[0]?.id || '');
    setConfirmDeleteDescId(null);
  };

  const handleSaveDescriptionEdit = async (id: string) => {
    const trimmed = editDescText.trim();
    if (!trimmed) return;
    const cat = categories.find((c) => c.id === editDescCategoryId) || categories[0];
    if (!cat) return;
    await updateQuickItem(id, {
      name: trimmed,
      categoryId: cat.id,
      category: cat.name,
      defaultAmountCents: 0,
    });
    setEditingDescId(null);
  };

  const handleDeleteDescription = async (id: string) => {
    await deleteQuickItem(id);
    setConfirmDeleteDescId(null);
  };

  return (
    <div className="max-w-3xl mx-auto w-full space-y-6 screen-enter">
      <section className="bg-[#19251D] border border-[#294333] rounded-3xl p-5 sm:p-6 shadow-[0_12px_36px_rgba(0,0,0,0.35)]">
        <div className="pb-5 mb-5 border-b border-[#294333]">
          <h1 className="text-xl font-bold text-[#F5FFF7]">Gerenciar cadastros</h1>
          <p className="text-sm text-[#9EC2AA] mt-1">
            Administre categorias, itens com valor fixo e descrições padrão para acelerar seus lançamentos.
          </p>

          {/* Seletor das 3 áreas */}
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#101713] border border-[#294333] rounded-2xl mt-5">
            {(
              [
                { id: 'categories', label: `Categorias (${categories.length})` },
                { id: 'items', label: `Itens (${presetItems.length})` },
                { id: 'descriptions', label: `Descrições (${presetDescriptions.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSection(tab.id)}
                className={`min-h-[42px] px-2 sm:px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl transition-colors cursor-pointer whitespace-nowrap truncate ${
                  section === tab.id
                    ? 'bg-[#20D66B]/20 text-[#65FF91]'
                    : 'text-[#9EC2AA] hover:text-[#F5FFF7]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* SEÇÃO 1: CATEGORIAS */}
        {section === 'categories' && (
          <div>
            <form onSubmit={handleAddCategory} className="space-y-4 mb-6 pb-6 border-b border-[#294333]">
              <div>
                <label htmlFor="new-cat-name" className="block text-sm font-semibold text-[#D6F2DF] mb-2">
                  Adicionar categoria
                </label>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    id="new-cat-name"
                    type="text"
                    maxLength={60}
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="Ex: Saúde, Assinaturas, Pet..."
                    className="flex-1 min-h-[48px] px-4 py-2.5 rounded-2xl border border-[#294333] bg-[#101713] text-sm text-[#F5FFF7] placeholder:text-[#668572] focus:outline-none focus:border-[#65FF91]"
                  />
                  <button
                    type="submit"
                    disabled={catSaving}
                    className="min-h-[48px] px-5 py-2.5 rounded-2xl bg-[#20D66B] hover:bg-[#65FF91] disabled:bg-[#294333] text-[#09140D] text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    Adicionar
                  </button>
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-[#9EC2AA] mb-2">Cor</span>
                <div className="flex flex-wrap gap-2">
                  {CATEGORY_COLOR_PALETTE.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setNewCatColor(color)}
                      aria-label={`Selecionar cor ${color}`}
                      className={`w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer transition-transform ${
                        newCatColor === color ? 'ring-2 ring-offset-2 ring-offset-[#19251D] ring-[#65FF91] scale-105' : ''
                      }`}
                      style={{ backgroundColor: color }}
                    >
                      {newCatColor === color && <Check className="w-4 h-4 text-white" />}
                    </button>
                  ))}
                </div>
              </div>

              {catError && (
                <p role="alert" className="text-sm font-semibold text-rose-400">
                  {catError}
                </p>
              )}
            </form>

            {categories.length === 0 ? (
              <p className="text-sm text-[#9EC2AA] text-center py-6">
                Nenhuma categoria cadastrada.
              </p>
            ) : (
              <ul className="divide-y divide-[#294333]/60">
                {categories.map((cat) => {
                  const isEditing = editingCatId === cat.id;
                  const isDeleting = confirmDeleteCatId === cat.id;

                  return (
                    <li key={cat.id} className="py-3.5">
                      {isEditing ? (
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              maxLength={60}
                              value={editCatName}
                              onChange={(e) => setEditCatName(e.target.value)}
                              className="flex-1 min-w-[160px] min-h-[44px] px-3.5 py-2 rounded-xl border border-[#294333] bg-[#101713] text-sm text-[#F5FFF7] focus:outline-none focus:border-[#65FF91]"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveCategoryEdit(cat.id)}
                              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#20D66B] text-[#09140D] text-xs font-extrabold cursor-pointer"
                            >
                              Salvar
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingCatId(null)}
                              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#294333] bg-[#101713] text-[#D6F2DF] text-xs font-semibold cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {CATEGORY_COLOR_PALETTE.map((color) => (
                              <button
                                key={color}
                                type="button"
                                onClick={() => setEditCatColor(color)}
                                aria-label={`Cor ${color}`}
                                className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer ${
                                  editCatColor === color
                                    ? 'ring-2 ring-offset-1 ring-offset-[#19251D] ring-[#65FF91]'
                                    : ''
                                }`}
                                style={{ backgroundColor: color }}
                              >
                                {editCatColor === color && <Check className="w-3.5 h-3.5 text-white" />}
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className="w-3.5 h-3.5 rounded-sm shrink-0"
                              style={{ backgroundColor: cat.color }}
                              aria-hidden="true"
                            />
                            <span className="text-sm sm:text-base font-semibold text-[#F5FFF7] truncate">
                              {cat.name}
                            </span>
                          </div>

                          {isDeleting ? (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleDeleteCategory(cat.id)}
                                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteCatId(null)}
                                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#294333] bg-[#101713] text-[#D6F2DF] text-xs cursor-pointer"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => startEditCategory(cat)}
                                aria-label={`Editar categoria ${cat.name}`}
                                className="min-h-[42px] min-w-[42px] px-2.5 rounded-xl text-[#9EC2AA] hover:text-[#65FF91] hover:bg-[#101713] inline-flex items-center justify-center cursor-pointer"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteCatId(cat.id)}
                                aria-label={`Excluir categoria ${cat.name}`}
                                className="min-h-[42px] min-w-[42px] px-2.5 rounded-xl text-[#9EC2AA] hover:text-rose-400 hover:bg-rose-500/10 inline-flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {/* SEÇÃO 2: ITENS (COM VALOR FIXO) */}
        {section === 'items' && (
          <div>
            <form onSubmit={handleAddItem} className="space-y-4 mb-6 pb-6 border-b border-[#294333]">
              <div>
                <label htmlFor="new-item-name" className="block text-sm font-semibold text-[#D6F2DF] mb-2">
                  Nome do item
                </label>
                <input
                  id="new-item-name"
                  type="text"
                  maxLength={120}
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  placeholder="Ex: Café expresso, Marmita, Passagem..."
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl border border-[#294333] bg-[#101713] text-sm text-[#F5FFF7] placeholder:text-[#668572] focus:outline-none focus:border-[#65FF91]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="new-item-cat" className="block text-sm font-semibold text-[#D6F2DF] mb-2">
                    Categoria
                  </label>
                  <select
                    id="new-item-cat"
                    value={newItemCategoryId}
                    onChange={(e) => setNewItemCategoryId(e.target.value)}
                    className="w-full min-h-[48px] px-3.5 py-2.5 rounded-2xl border border-[#294333] bg-[#101713] text-sm text-[#F5FFF7] focus:outline-none focus:border-[#65FF91]"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="new-item-amount" className="block text-sm font-semibold text-[#D6F2DF] mb-2">
                    Valor padrão (R$)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#20D66B]">
                      R$
                    </span>
                    <input
                      id="new-item-amount"
                      type="text"
                      inputMode="decimal"
                      value={newItemAmount}
                      onChange={(e) => setNewItemAmount(e.target.value)}
                      placeholder="0,00"
                      className="w-full min-h-[48px] pl-10 pr-3.5 py-2.5 rounded-2xl border border-[#294333] bg-[#101713] text-sm font-bold font-mono tabular-nums text-[#65FF91] placeholder:text-[#668572] focus:outline-none focus:border-[#65FF91]"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={itemSaving || categories.length === 0}
                className="w-full min-h-[48px] px-5 py-2.5 rounded-2xl bg-[#20D66B] hover:bg-[#65FF91] disabled:bg-[#294333] text-[#09140D] text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" />
                Cadastrar item
              </button>

              {itemError && (
                <p role="alert" className="text-sm font-semibold text-rose-400">
                  {itemError}
                </p>
              )}
            </form>

            {presetItems.length === 0 ? (
              <div className="py-10 px-4 text-center border border-dashed border-[#294333] rounded-2xl bg-[#101713]/50">
                <p className="text-sm font-semibold text-[#F5FFF7]">
                  Nenhum item com valor cadastrado
                </p>
                <p className="text-xs text-[#9EC2AA] mt-1">
                  Itens cadastrados aqui aparecem como atalho na tela Cadastrar preenchendo descrição, categoria e valor.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[#294333]/60">
                {presetItems.map((item) => {
                  const isEditing = editingItemId === item.id;
                  const isDeleting = confirmDeleteItemId === item.id;

                  return (
                    <li key={item.id} className="py-3.5">
                      {isEditing ? (
                        <div className="space-y-2.5">
                          <input
                            type="text"
                            maxLength={120}
                            value={editItemName}
                            onChange={(e) => setEditItemName(e.target.value)}
                            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#294333] bg-[#101713] text-sm text-[#F5FFF7]"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <select
                              value={editItemCategoryId}
                              onChange={(e) => setEditItemCategoryId(e.target.value)}
                              className="min-h-[44px] px-3 py-2 rounded-xl border border-[#294333] bg-[#101713] text-sm text-[#F5FFF7]"
                            >
                              {categories.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              inputMode="decimal"
                              value={editItemAmount}
                              onChange={(e) => setEditItemAmount(e.target.value)}
                              placeholder="0,00"
                              className="min-h-[44px] px-3 py-2 rounded-xl border border-[#294333] bg-[#101713] text-sm font-bold font-mono tabular-nums text-[#65FF91]"
                            />
                          </div>
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingItemId(null)}
                              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#294333] bg-[#101713] text-xs font-semibold text-[#D6F2DF] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveItemEdit(item.id)}
                              className="min-h-[40px] px-4 py-1.5 rounded-xl bg-[#20D66B] text-[#09140D] text-xs font-extrabold cursor-pointer"
                            >
                              Salvar item
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm sm:text-base font-semibold text-[#F5FFF7] truncate">
                              {item.name}
                            </p>
                            <p className="text-xs text-[#9EC2AA] mt-0.5">
                              <span>{item.category}</span>
                              <span aria-hidden="true"> · </span>
                              <span className="font-mono tabular-nums text-[#65FF91] font-bold">
                                {formatBRL(item.defaultAmountCents)}
                              </span>
                            </p>
                          </div>

                          {isDeleting ? (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleDeleteItem(item.id)}
                                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteItemId(null)}
                                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#294333] bg-[#101713] text-[#D6F2DF] text-xs cursor-pointer"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => startEditItem(item)}
                                aria-label={`Editar item ${item.name}`}
                                className="min-h-[42px] min-w-[42px] px-2.5 rounded-xl text-[#9EC2AA] hover:text-[#65FF91] hover:bg-[#101713] inline-flex items-center justify-center cursor-pointer"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteItemId(item.id)}
                                aria-label={`Excluir item ${item.name}`}
                                className="min-h-[42px] min-w-[42px] px-2.5 rounded-xl text-[#9EC2AA] hover:text-rose-400 hover:bg-rose-500/10 inline-flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {/* SEÇÃO 3: DESCRIÇÕES PADRÃO */}
        {section === 'descriptions' && (
          <div>
            <form
              onSubmit={handleAddDescription}
              className="space-y-4 mb-6 pb-6 border-b border-[#294333]"
            >
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-7">
                  <label
                    htmlFor="new-desc-text"
                    className="block text-sm font-semibold text-[#D6F2DF] mb-2"
                  >
                    Descrição padrão
                  </label>
                  <input
                    id="new-desc-text"
                    type="text"
                    maxLength={120}
                    value={newDescText}
                    onChange={(e) => setNewDescText(e.target.value)}
                    placeholder="Ex: Uber trabalho, Almoço no centro, Mercado da semana..."
                    className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl border border-[#294333] bg-[#101713] text-sm text-[#F5FFF7] placeholder:text-[#668572] focus:outline-none focus:border-[#65FF91]"
                  />
                </div>

                <div className="sm:col-span-5">
                  <label
                    htmlFor="new-desc-cat"
                    className="block text-sm font-semibold text-[#D6F2DF] mb-2"
                  >
                    Categoria vinculada
                  </label>
                  <select
                    id="new-desc-cat"
                    value={newDescCategoryId}
                    onChange={(e) => setNewDescCategoryId(e.target.value)}
                    className="w-full min-h-[48px] px-3.5 py-2.5 rounded-2xl border border-[#294333] bg-[#101713] text-sm text-[#F5FFF7] focus:outline-none focus:border-[#65FF91]"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={descSaving || categories.length === 0}
                className="w-full min-h-[48px] px-5 py-2.5 rounded-2xl bg-[#20D66B] hover:bg-[#65FF91] disabled:bg-[#294333] text-[#09140D] text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" />
                Cadastrar descrição padrão
              </button>

              {descError && (
                <p role="alert" className="text-sm font-semibold text-rose-400">
                  {descError}
                </p>
              )}
            </form>

            {presetDescriptions.length === 0 ? (
              <div className="py-10 px-4 text-center border border-dashed border-[#294333] rounded-2xl bg-[#101713]/50">
                <p className="text-sm font-semibold text-[#F5FFF7]">
                  Nenhuma descrição padrão cadastrada
                </p>
                <p className="text-xs text-[#9EC2AA] mt-1">
                  Cadastre descrições frequentes de valor variável (como Uber ou Mercado) para preencher com 1 toque.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[#294333]/60">
                {presetDescriptions.map((desc) => {
                  const isEditing = editingDescId === desc.id;
                  const isDeleting = confirmDeleteDescId === desc.id;

                  return (
                    <li key={desc.id} className="py-3.5">
                      {isEditing ? (
                        <div className="space-y-2.5">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              type="text"
                              maxLength={120}
                              value={editDescText}
                              onChange={(e) => setEditDescText(e.target.value)}
                              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[#294333] bg-[#101713] text-sm text-[#F5FFF7]"
                            />
                            <select
                              value={editDescCategoryId}
                              onChange={(e) => setEditDescCategoryId(e.target.value)}
                              className="min-h-[44px] px-3 py-2 rounded-xl border border-[#294333] bg-[#101713] text-sm text-[#F5FFF7]"
                            >
                              {categories.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingDescId(null)}
                              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#294333] bg-[#101713] text-xs font-semibold text-[#D6F2DF] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveDescriptionEdit(desc.id)}
                              className="min-h-[40px] px-4 py-1.5 rounded-xl bg-[#20D66B] text-[#09140D] text-xs font-extrabold cursor-pointer"
                            >
                              Salvar descrição
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm sm:text-base font-semibold text-[#F5FFF7] truncate">
                              {desc.name}
                            </p>
                            <p className="text-xs text-[#9EC2AA] mt-0.5">{desc.category}</p>
                          </div>

                          {isDeleting ? (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleDeleteDescription(desc.id)}
                                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteDescId(null)}
                                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#294333] bg-[#101713] text-[#D6F2DF] text-xs cursor-pointer"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => startEditDescription(desc)}
                                aria-label={`Editar descrição ${desc.name}`}
                                className="min-h-[42px] min-w-[42px] px-2.5 rounded-xl text-[#9EC2AA] hover:text-[#65FF91] hover:bg-[#101713] inline-flex items-center justify-center cursor-pointer"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteDescId(desc.id)}
                                aria-label={`Excluir descrição ${desc.name}`}
                                className="min-h-[42px] min-w-[42px] px-2.5 rounded-xl text-[#9EC2AA] hover:text-rose-400 hover:bg-rose-500/10 inline-flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
