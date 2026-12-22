import React, { useMemo, useState } from 'react';
import {
  Boxes,
  Edit3,
  Minus,
  PackagePlus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  InventoryItem,
  ItemCategory,
  PackageLineItem,
  RentalOrder,
  RentalPackage,
  UserRole,
} from '../types/rental';
import { formatCurrency, getReservedQuantitiesOnDate, toLocalDateString } from '../utils/dateUtils';
import { PackagesSection } from './PackagesSection';

interface InventoryViewProps {
  inventory: InventoryItem[];
  packages: RentalPackage[];
  orders: RentalOrder[];
  userRole: UserRole;
  onCreateItem: (item: {
    name: string;
    category: ItemCategory;
    unitPrice: number;
    totalStock: number;
    description: string;
  }) => Promise<boolean>;
  onUpdateItem: (
    itemId: string,
    patch: {
      name?: string;
      category?: ItemCategory;
      description?: string;
      unitPrice?: number;
      totalStock?: number;
    }
  ) => void;
  onRequestDeleteItem: (item: InventoryItem) => void;
  onCreatePackage: (params: {
    name: string;
    description: string;
    price: number;
    items: PackageLineItem[];
  }) => Promise<boolean>;
  onUpdatePackage: (
    id: string,
    patch: {
      name: string;
      description: string;
      price: number;
      items: PackageLineItem[];
    }
  ) => Promise<boolean>;
  onRequestDeletePackage: (pkg: RentalPackage) => void;
}

type CategoryFilter = 'todas' | ItemCategory;
type CatalogMode = 'articulos' | 'paquetes';

const CATEGORY_OPTIONS: Array<{ value: ItemCategory; label: string }> = [
  { value: 'sillas', label: 'Sillas' },
  { value: 'mesas', label: 'Mesas' },
  { value: 'brincabrincas', label: 'Brincabrincas' },
  { value: 'calentones', label: 'Calentones' },
  { value: 'carpas', label: 'Carpas 6×3 m' },
  { value: 'otro', label: 'Otro equipo' },
];

const CATEGORY_LABELS: Record<ItemCategory, string> = {
  sillas: 'Sillas',
  mesas: 'Mesas',
  brincabrincas: 'Brincabrincas',
  calentones: 'Calentones',
  carpas: 'Carpas 6×3 m',
  otro: 'Otro equipo',
};

const CATEGORY_ROW_ACCENT: Record<ItemCategory, string> = {
  sillas: 'text-violet-700',
  mesas: 'text-rose-700',
  brincabrincas: 'text-amber-700',
  calentones: 'text-orange-700',
  carpas: 'text-teal-700',
  otro: 'text-indigo-700',
};

export const InventoryView: React.FC<InventoryViewProps> = ({
  inventory,
  packages,
  orders,
  userRole,
  onCreateItem,
  onUpdateItem,
  onRequestDeleteItem,
  onCreatePackage,
  onUpdatePackage,
  onRequestDeletePackage,
}) => {
  const [mode, setMode] = useState<CatalogMode>('articulos');
  const [checkDate, setCheckDate] = useState(() => toLocalDateString(new Date()));
  const [category, setCategory] = useState<CategoryFilter>('todas');
  const [formOpen, setFormOpen] = useState(false);
  const [packageFormOpen, setPackageFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);

  const [name, setName] = useState('');
  const [itemCategory, setItemCategory] = useState<ItemCategory>('sillas');
  const [unitPrice, setUnitPrice] = useState<number>(0);
  const [totalStock, setTotalStock] = useState<number>(0);
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const isAdmin = userRole === 'admin';

  const reservedMap = useMemo(
    () => getReservedQuantitiesOnDate(orders, checkDate),
    [orders, checkDate]
  );

  const visibleItems = useMemo(() => {
    if (category === 'todas') return inventory;
    return inventory.filter((item) => item.category === category);
  }, [inventory, category]);

  const totalUnits = useMemo(
    () => inventory.reduce((acc, item) => acc + item.totalStock, 0),
    [inventory]
  );

  const openCreateForm = () => {
    setMode('articulos');
    setPackageFormOpen(false);
    setEditingItem(null);
    setName('');
    setItemCategory('sillas');
    setUnitPrice(0);
    setTotalStock(0);
    setDescription('');
    setFormError('');
    setFormOpen(true);
  };

  const openCreatePackageForm = () => {
    setMode('paquetes');
    setFormOpen(false);
    setEditingItem(null);
    setPackageFormOpen(true);
  };

  const openEditForm = (item: InventoryItem) => {
    setEditingItem(item);
    setName(item.name);
    setItemCategory(item.category);
    setUnitPrice(item.unitPrice);
    setTotalStock(item.totalStock);
    setDescription(item.description);
    setFormError('');
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (cleanName.length < 2) {
      setFormError('Escribe el nombre del artículo (mínimo 2 caracteres).');
      return;
    }

    setFormError('');
    setSaving(true);
    try {
      if (editingItem) {
        onUpdateItem(editingItem.id, {
          name: cleanName,
          category: itemCategory,
          unitPrice: Math.max(0, Number(unitPrice) || 0),
          totalStock: Math.max(0, Math.floor(Number(totalStock) || 0)),
          description: description.trim(),
        });
        setFormOpen(false);
        setEditingItem(null);
      } else {
        const ok = await onCreateItem({
          name: cleanName,
          category: itemCategory,
          unitPrice: Math.max(0, Number(unitPrice) || 0),
          totalStock: Math.max(0, Math.floor(Number(totalStock) || 0)),
          description: description.trim(),
        });
        if (ok) {
          setFormOpen(false);
        }
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Mode Switcher + Primary Action Buttons */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-gradient-to-r from-teal-100/80 via-fuchsia-50/70 to-amber-100/75 border-2 border-teal-200 rounded-3xl p-4 sm:p-5 shadow-xs">
        <div className="flex items-center gap-1 p-1 bg-white/80 border border-teal-200 rounded-2xl w-fit">
          <button
            type="button"
            onClick={() => setMode('articulos')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              mode === 'articulos'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'text-teal-900 hover:bg-teal-50'
            }`}
          >
            <PackagePlus className="w-3.5 h-3.5" />
            <span>Artículos ({inventory.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('paquetes')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              mode === 'paquetes'
                ? 'bg-fuchsia-600 text-white shadow-xs'
                : 'text-fuchsia-900 hover:bg-fuchsia-50'
            }`}
          >
            <Boxes className="w-3.5 h-3.5" />
            <span>Paquetes ({packages.length})</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {mode === 'articulos' && (
            <div className="flex items-center gap-2">
              <label htmlFor="inventory-date" className="text-xs font-bold text-teal-950 whitespace-nowrap">
                Fecha:
              </label>
              <input
                id="inventory-date"
                type="date"
                value={checkDate}
                onChange={(e) => setCheckDate(e.target.value)}
                className="px-3 py-2 rounded-xl border-2 border-teal-200 bg-white font-mono text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-teal-500"
              />
              <span className="hidden sm:inline text-xs font-bold text-teal-900 tabular-nums whitespace-nowrap">
                {totalUnits} piezas
              </span>
            </div>
          )}

          {isAdmin && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={openCreateForm}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 text-white text-xs font-bold hover:from-teal-700 hover:to-emerald-700 transition-colors whitespace-nowrap shrink-0 shadow-xs"
              >
                <PackagePlus className="w-4 h-4" />
                <span>Agregar artículo</span>
              </button>
              <button
                type="button"
                onClick={openCreatePackageForm}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-fuchsia-600 to-rose-600 text-white text-xs font-bold hover:from-fuchsia-700 hover:to-rose-700 transition-colors whitespace-nowrap shrink-0 shadow-xs"
              >
                <Boxes className="w-4 h-4" />
                <span>Agregar paquete</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {mode === 'paquetes' ? (
        <PackagesSection
          packages={packages}
          inventory={inventory}
          userRole={userRole}
          formOpen={packageFormOpen}
          onSetFormOpen={setPackageFormOpen}
          onGoToAddArticle={openCreateForm}
          onCreatePackage={onCreatePackage}
          onUpdatePackage={onUpdatePackage}
          onRequestDeletePackage={onRequestDeletePackage}
        />
      ) : (
        <>
          {/* Category Filter Strip */}
          {inventory.length > 0 && (
            <div className="flex items-center gap-1 p-1 bg-white border border-teal-200/80 rounded-2xl overflow-x-auto w-fit max-w-full">
              {(
                [
                  { id: 'todas', label: 'Todo' },
                  { id: 'sillas', label: 'Sillas' },
                  { id: 'mesas', label: 'Mesas' },
                  { id: 'brincabrincas', label: 'Brincabrincas' },
                  { id: 'calentones', label: 'Calentones' },
                  { id: 'carpas', label: 'Carpas' },
                  { id: 'otro', label: 'Otros' },
                ] as Array<{ id: CategoryFilter; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategory(tab.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    category === tab.id
                      ? 'bg-teal-600 text-white shadow-xs'
                      : 'text-teal-900 hover:bg-teal-50'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          {/* Add / Edit Custom Inventory Item Form */}
          {isAdmin && formOpen && (
            <form
              onSubmit={handleSubmit}
              className="bg-white border-2 border-teal-300 rounded-3xl overflow-hidden shadow-sm"
            >
              <div className="px-5 py-3.5 bg-gradient-to-r from-teal-600 via-emerald-600 to-cyan-600 text-white flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <PackagePlus className="w-5 h-5" />
                  <h2 className="font-display text-sm sm:text-base font-extrabold">
                    {editingItem ? 'Editar artículo del inventario' : 'Agregar nuevo artículo al inventario'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFormOpen(false);
                    setEditingItem(null);
                  }}
                  aria-label="Cerrar formulario de inventario"
                  className="p-1.5 rounded-xl text-white/90 hover:bg-white/20 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                {formError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="sm:col-span-2">
                    <label htmlFor="inv-name" className="block text-xs font-bold text-stone-700 mb-1">
                      Nombre del artículo *
                    </label>
                    <input
                      id="inv-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ej. Silla plegable blanca, Brincabrinca castillo..."
                      className="w-full px-3 py-2.5 rounded-xl border-2 border-stone-200 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-teal-500"
                    />
                  </div>

                  <div>
                    <label htmlFor="inv-category" className="block text-xs font-bold text-stone-700 mb-1">
                      Categoría
                    </label>
                    <select
                      id="inv-category"
                      value={itemCategory}
                      onChange={(e) => setItemCategory(e.target.value as ItemCategory)}
                      className="w-full px-3 py-2.5 rounded-xl border-2 border-stone-200 bg-white text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-teal-500"
                    >
                      {CATEGORY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="inv-price" className="block text-xs font-bold text-stone-700 mb-1">
                        Precio (MXN)
                      </label>
                      <input
                        id="inv-price"
                        type="number"
                        min={0}
                        step={1}
                        value={unitPrice}
                        onChange={(e) => setUnitPrice(Math.max(0, Number(e.target.value) || 0))}
                        className="w-full px-3 py-2.5 rounded-xl border-2 border-violet-200 bg-violet-50/40 font-mono text-sm font-bold text-stone-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-violet-500/25 focus:border-violet-500"
                      />
                    </div>
                    <div>
                      <label htmlFor="inv-stock" className="block text-xs font-bold text-stone-700 mb-1">
                        Cantidad
                      </label>
                      <input
                        id="inv-stock"
                        type="number"
                        min={0}
                        step={1}
                        value={totalStock}
                        onChange={(e) =>
                          setTotalStock(Math.max(0, Math.floor(Number(e.target.value) || 0)))
                        }
                        className="w-full px-3 py-2.5 rounded-xl border-2 border-teal-200 bg-teal-50/40 font-mono text-sm font-bold text-stone-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-teal-500"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label htmlFor="inv-desc" className="block text-xs font-bold text-stone-700 mb-1">
                    Descripción o notas (opcional)
                  </label>
                  <input
                    id="inv-desc"
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Ej. Medidas, capacidad, si incluye instalación o paquetes de 6 y 8"
                    className="w-full px-3 py-2.5 rounded-xl border-2 border-stone-200 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-teal-500"
                  />
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setFormOpen(false);
                      setEditingItem(null);
                    }}
                    className="px-4 py-2 rounded-xl border-2 border-stone-200 bg-white text-xs font-bold text-stone-700 hover:bg-stone-50 transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold hover:bg-teal-700 disabled:opacity-60 transition-colors"
                  >
                    <PackagePlus className="w-4 h-4" />
                    <span>
                      {saving
                        ? 'Guardando...'
                        : editingItem
                          ? 'Guardar cambios'
                          : 'Guardar en inventario'}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Inventory Table or Friendly Empty State */}
          <div className="bg-white border-2 border-teal-200/80 rounded-3xl overflow-hidden shadow-xs">
            {inventory.length === 0 ? (
              <div className="px-6 py-16 text-center space-y-4 bg-gradient-to-b from-white via-teal-50/40 to-amber-50/40">
                <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-teal-500 via-emerald-500 to-amber-400 text-white flex items-center justify-center mx-auto shadow-sm">
                  <PackagePlus className="w-8 h-8" />
                </div>
                <div className="space-y-1.5 max-w-md mx-auto">
                  <h3 className="font-display text-lg font-extrabold text-stone-900">
                    Tu inventario empieza vacío
                  </h3>
                  <p className="text-sm text-stone-600 leading-relaxed">
                    No agregamos artículos preestablecidos para que tú registres únicamente el equipo real de tu negocio. Después podrás combinarlos en tus propios paquetes.
                  </p>
                </div>
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={openCreateForm}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-teal-600 to-emerald-600 text-white text-sm font-bold hover:from-teal-700 hover:to-emerald-700 transition-colors shadow-sm"
                  >
                    <PackagePlus className="w-4 h-4" />
                    <span>Agregar mi primer artículo</span>
                  </button>
                ) : (
                  <p className="text-xs font-semibold text-teal-800">
                    Pide al administrador que agregue los artículos disponibles en el catálogo.
                  </p>
                )}
              </div>
            ) : visibleItems.length === 0 ? (
              <div className="px-6 py-12 text-center space-y-2">
                <p className="text-sm font-bold text-stone-800">
                  No hay artículos en la categoría «{category === 'todas' ? 'Todo' : CATEGORY_LABELS[category]}».
                </p>
                <button
                  type="button"
                  onClick={() => setCategory('todas')}
                  className="px-4 py-2 rounded-xl border border-teal-200 bg-teal-50 text-xs font-bold text-teal-800 hover:bg-teal-100 transition-colors"
                >
                  Ver todo el inventario
                </button>
              </div>
            ) : (
              <>
                <div className="px-5 py-3.5 border-b border-teal-100 bg-gradient-to-r from-teal-50/80 via-rose-50/40 to-amber-50/60 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-stone-700">
                    {isAdmin
                      ? 'Edita el precio, stock o detalles de cada artículo. Todos los cambios se sincronizan al instante con el equipo.'
                      : 'Consulta el inventario disponible y reservado para preparar las salidas del día.'}
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-stone-200 bg-stone-50/90 text-xs font-bold text-stone-600">
                        <th className="py-3.5 px-5">Artículo de renta</th>
                        <th className="py-3.5 px-4 whitespace-nowrap">Categoría</th>
                        <th className="py-3.5 px-4 text-right whitespace-nowrap">
                          {isAdmin ? 'Precio (MXN)' : 'Tarifa base'}
                        </th>
                        <th className="py-3.5 px-4 text-right whitespace-nowrap">Reservados</th>
                        <th className="py-3.5 px-4 text-right whitespace-nowrap">Disponibles</th>
                        <th className="py-3.5 px-4 text-right whitespace-nowrap">Stock total</th>
                        {isAdmin && (
                          <th className="py-3.5 px-5 text-right whitespace-nowrap">Acciones</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 text-sm">
                      {visibleItems.map((item) => {
                        const reserved = reservedMap[item.id] || 0;
                        const available = Math.max(0, item.totalStock - reserved);
                        const lowStock = available <= Math.max(1, Math.ceil(item.totalStock * 0.15));
                        const step = item.category === 'sillas' ? 6 : 1;

                        return (
                          <tr key={item.id} className="hover:bg-teal-50/35 transition-colors">
                            <td className="py-4 px-5 min-w-[220px]">
                              <p className="font-bold text-stone-900">{item.name}</p>
                              {item.description && (
                                <p className="text-xs text-stone-500 mt-0.5">{item.description}</p>
                              )}
                            </td>
                            <td
                              className={`py-4 px-4 text-xs font-bold whitespace-nowrap ${CATEGORY_ROW_ACCENT[item.category]}`}
                            >
                              {CATEGORY_LABELS[item.category]}
                            </td>
                            <td className="py-4 px-4 text-right whitespace-nowrap">
                              {isAdmin ? (
                                <div className="inline-flex items-center justify-end gap-1 rounded-xl border border-violet-200 bg-violet-50/60 px-2.5 py-1">
                                  <span className="font-mono text-xs font-bold text-violet-700">$</span>
                                  <input
                                    type="number"
                                    min={0}
                                    step={5}
                                    value={item.unitPrice}
                                    onChange={(e) => {
                                      const val = Math.max(0, Number(e.target.value) || 0);
                                      onUpdateItem(item.id, { unitPrice: val });
                                    }}
                                    aria-label={`Editar precio de ${item.name}`}
                                    className="w-20 bg-transparent font-mono text-xs font-bold text-stone-900 text-right tabular-nums focus:outline-none"
                                  />
                                </div>
                              ) : (
                                <span className="font-mono text-xs font-bold text-stone-700 tabular-nums">
                                  {formatCurrency(item.unitPrice)}
                                </span>
                              )}
                            </td>
                            <td className="py-4 px-4 text-right font-mono text-xs font-semibold text-stone-700 tabular-nums whitespace-nowrap">
                              {reserved}
                            </td>
                            <td className="py-4 px-4 text-right font-mono text-xs font-bold tabular-nums whitespace-nowrap">
                              <span className={lowStock ? 'text-amber-700' : 'text-teal-700'}>
                                {available} libres
                              </span>
                            </td>
                            <td className="py-4 px-4 text-right whitespace-nowrap">
                              {isAdmin ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateItem(item.id, {
                                        totalStock: Math.max(0, item.totalStock - step),
                                      })
                                    }
                                    aria-label={`Reducir stock de ${item.name}`}
                                    className="p-1.5 rounded-lg border border-stone-200 bg-white text-stone-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors"
                                  >
                                    <Minus className="w-3.5 h-3.5" />
                                  </button>
                                  <span className="font-mono text-xs font-bold text-stone-900 w-9 text-center tabular-nums">
                                    {item.totalStock}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateItem(item.id, {
                                        totalStock: item.totalStock + step,
                                      })
                                    }
                                    aria-label={`Aumentar stock de ${item.name}`}
                                    className="p-1.5 rounded-lg border border-stone-200 bg-white text-stone-600 hover:bg-teal-50 hover:text-teal-700 hover:border-teal-200 transition-colors"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <span className="font-mono text-xs font-bold text-stone-900 tabular-nums">
                                  {item.totalStock}
                                </span>
                              )}
                            </td>
                            {isAdmin && (
                              <td className="py-4 px-5 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => openEditForm(item)}
                                    title={`Editar ${item.name}`}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-violet-200 bg-violet-50 text-xs font-bold text-violet-800 hover:bg-violet-100 transition-colors whitespace-nowrap shrink-0"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                    <span>Editar</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onRequestDeleteItem(item)}
                                    title={`Eliminar ${item.name}`}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-rose-300 bg-rose-50 text-xs font-bold text-rose-700 hover:bg-rose-600 hover:text-white transition-colors whitespace-nowrap shrink-0"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Eliminar</span>
                                  </button>
                                </div>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
};
