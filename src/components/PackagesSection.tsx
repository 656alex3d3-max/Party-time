import React, { useMemo, useState } from 'react';
import {
  Boxes,
  Edit3,
  Minus,
  PackagePlus,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { InventoryItem, PackageLineItem, RentalPackage, UserRole } from '../types/rental';
import { formatCurrency } from '../utils/dateUtils';

interface PackagesSectionProps {
  packages: RentalPackage[];
  inventory: InventoryItem[];
  userRole: UserRole;
  formOpen: boolean;
  onSetFormOpen: (open: boolean) => void;
  onGoToAddArticle: () => void;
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

const CARD_THEMES = [
  {
    border: 'border-fuchsia-200',
    header: 'from-fuchsia-600 via-pink-500 to-rose-500',
    priceText: 'text-fuchsia-700',
    accentBg: 'bg-fuchsia-50/60',
  },
  {
    border: 'border-amber-200',
    header: 'from-amber-500 via-orange-500 to-rose-500',
    priceText: 'text-amber-800',
    accentBg: 'bg-amber-50/60',
  },
  {
    border: 'border-teal-200',
    header: 'from-teal-600 via-emerald-500 to-cyan-500',
    priceText: 'text-teal-800',
    accentBg: 'bg-teal-50/60',
  },
  {
    border: 'border-violet-200',
    header: 'from-violet-600 via-indigo-500 to-fuchsia-500',
    priceText: 'text-violet-800',
    accentBg: 'bg-violet-50/60',
  },
];

export const PackagesSection: React.FC<PackagesSectionProps> = ({
  packages,
  inventory,
  userRole,
  formOpen,
  onSetFormOpen,
  onGoToAddArticle,
  onCreatePackage,
  onUpdatePackage,
  onRequestDeletePackage,
}) => {
  const isAdmin = userRole === 'admin';
  const [editingPkg, setEditingPkg] = useState<RentalPackage | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState<number>(0);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const selectedItems: PackageLineItem[] = useMemo(() => {
    return inventory
      .filter((it) => (quantities[it.id] || 0) > 0)
      .map((it) => ({
        itemId: it.id,
        name: it.name,
        quantity: quantities[it.id] || 0,
      }));
  }, [inventory, quantities]);

  const suggestedTotal = useMemo(() => {
    return inventory.reduce((sum, it) => sum + (quantities[it.id] || 0) * it.unitPrice, 0);
  }, [inventory, quantities]);

  const openNewForm = () => {
    setEditingPkg(null);
    setName('');
    setDescription('');
    setPrice(0);
    setQuantities({});
    setFormError('');
    onSetFormOpen(true);
  };

  const openEditForm = (pkg: RentalPackage) => {
    setEditingPkg(pkg);
    setName(pkg.name);
    setDescription(pkg.description);
    setPrice(pkg.price);
    const map: Record<string, number> = {};
    pkg.items.forEach((it) => {
      map[it.itemId] = it.quantity;
    });
    setQuantities(map);
    setFormError('');
    onSetFormOpen(true);
  };

  const setItemQty = (itemId: string, val: number) => {
    const clean = Math.max(0, Math.floor(Number.isNaN(val) ? 0 : val));
    setQuantities((prev) => ({ ...prev, [itemId]: clean }));
  };

  const handleClose = () => {
    setEditingPkg(null);
    setFormError('');
    onSetFormOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (cleanName.length < 2) {
      setFormError('Escribe un nombre para el paquete (mínimo 2 caracteres).');
      return;
    }
    if (selectedItems.length === 0) {
      setFormError('Agrega al menos un artículo de tu inventario al paquete.');
      return;
    }

    setFormError('');
    setSaving(true);
    try {
      const payload = {
        name: cleanName,
        description: description.trim(),
        price: Math.max(0, Number(price) || 0),
        items: selectedItems,
      };
      const ok = editingPkg
        ? await onUpdatePackage(editingPkg.id, payload)
        : await onCreatePackage(payload);
      if (ok) {
        handleClose();
      }
    } finally {
      setSaving(false);
    }
  };

  const getIndividualSum = (pkg: RentalPackage): number => {
    return pkg.items.reduce((acc, line) => {
      const inv = inventory.find((i) => i.id === line.itemId);
      return acc + (inv ? inv.unitPrice * line.quantity : 0);
    }, 0);
  };

  return (
    <div className="space-y-5">
      {/* Add / Edit Package Form */}
      {isAdmin && formOpen && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border-2 border-fuchsia-300 rounded-3xl overflow-hidden shadow-sm"
        >
          <div className="px-5 py-3.5 bg-gradient-to-r from-fuchsia-600 via-pink-600 to-amber-500 text-white flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Boxes className="w-5 h-5" />
              <h2 className="font-display text-sm sm:text-base font-extrabold">
                {editingPkg ? `Editar paquete «${editingPkg.name}»` : 'Crear nuevo paquete de renta'}
              </h2>
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Cerrar formulario de paquete"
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

            {inventory.length === 0 ? (
              <div className="p-6 rounded-2xl border-2 border-dashed border-fuchsia-200 bg-gradient-to-br from-fuchsia-50/70 via-white to-amber-50/60 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-500 text-white flex items-center justify-center mx-auto">
                  <PackagePlus className="w-6 h-6" />
                </div>
                <div className="space-y-1 max-w-md mx-auto">
                  <p className="text-sm font-bold text-stone-900">
                    Primero agrega artículos a tu inventario
                  </p>
                  <p className="text-xs text-stone-600">
                    Para armar un paquete necesitas elegir al menos un artículo real de tu catálogo (sillas, mesas, brincabrinca, carpa, etc.).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    onGoToAddArticle();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold hover:bg-teal-700 transition-colors"
                >
                  <PackagePlus className="w-4 h-4" />
                  <span>Ir a agregar artículo</span>
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2">
                    <label htmlFor="pkg-name" className="block text-xs font-bold text-stone-700 mb-1">
                      Nombre del paquete *
                    </label>
                    <input
                      id="pkg-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ej. Paquete 6 sillas, Paquete Fiesta 3 mesas + 24 sillas..."
                      className="w-full px-3 py-2.5 rounded-xl border-2 border-stone-200 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-fuchsia-500/25 focus:border-fuchsia-500"
                    />
                  </div>

                  <div>
                    <label htmlFor="pkg-price" className="block text-xs font-bold text-stone-700 mb-1">
                      Precio del paquete (MXN) *
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id="pkg-price"
                        type="number"
                        min={0}
                        step={1}
                        required
                        value={price}
                        onChange={(e) => setPrice(Math.max(0, Number(e.target.value) || 0))}
                        className="w-full px-3 py-2.5 rounded-xl border-2 border-fuchsia-200 bg-fuchsia-50/40 font-mono text-sm font-bold text-stone-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-fuchsia-500/25 focus:border-fuchsia-500"
                      />
                    </div>
                    {suggestedTotal > 0 && (
                      <button
                        type="button"
                        onClick={() => setPrice(suggestedTotal)}
                        className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-fuchsia-700 hover:text-fuchsia-900 transition-colors"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>Usar suma sugerida ({formatCurrency(suggestedTotal)})</span>
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label htmlFor="pkg-desc" className="block text-xs font-bold text-stone-700 mb-1">
                    Descripción (opcional)
                  </label>
                  <input
                    id="pkg-desc"
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Ej. Ideal para fiestas infantiles, incluye instalación"
                    className="w-full px-3 py-2.5 rounded-xl border-2 border-stone-200 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-fuchsia-500/25 focus:border-fuchsia-500"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-stone-800">
                      Elige los artículos y cantidades que incluye este paquete
                    </p>
                    <span className="text-xs font-mono font-bold text-fuchsia-700 tabular-nums">
                      Suma individual: {formatCurrency(suggestedTotal)}
                    </span>
                  </div>

                  <div className="border-2 border-stone-200 rounded-2xl divide-y divide-stone-100 overflow-hidden">
                    {inventory.map((item) => {
                      const qty = quantities[item.id] || 0;
                      const isChairs = item.category === 'sillas';
                      return (
                        <div
                          key={item.id}
                          className={`px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-colors ${
                            qty > 0 ? 'bg-fuchsia-50/45' : 'bg-white'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-stone-900">{item.name}</p>
                            <p className="text-[11px] text-stone-500 font-mono tabular-nums">
                              {formatCurrency(item.unitPrice)} c/u · {item.totalStock} en inventario
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {isChairs ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setItemQty(item.id, qty - 8)}
                                  className="px-2 py-1 rounded-lg border border-stone-200 bg-white text-[11px] font-mono font-bold text-stone-600 hover:bg-stone-100"
                                >
                                  -8
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setItemQty(item.id, qty - 6)}
                                  className="px-2 py-1 rounded-lg border border-stone-200 bg-white text-[11px] font-mono font-bold text-stone-600 hover:bg-stone-100"
                                >
                                  -6
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setItemQty(item.id, qty - 1)}
                                className="p-1.5 rounded-lg border border-stone-200 bg-white text-stone-600 hover:bg-stone-100"
                                aria-label={`Restar ${item.name}`}
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                            )}

                            <input
                              type="number"
                              min={0}
                              value={qty}
                              onChange={(e) => setItemQty(item.id, Number(e.target.value))}
                              aria-label={`Cantidad de ${item.name} en paquete`}
                              className="w-14 px-2 py-1 rounded-lg border-2 border-stone-200 bg-white font-mono text-xs font-bold text-stone-900 text-center tabular-nums"
                            />

                            {isChairs ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setItemQty(item.id, qty + 6)}
                                  className="px-2 py-1 rounded-lg border border-violet-200 bg-violet-50 text-[11px] font-mono font-bold text-violet-700 hover:bg-violet-100"
                                >
                                  +6
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setItemQty(item.id, qty + 8)}
                                  className="px-2 py-1 rounded-lg border border-violet-200 bg-violet-50 text-[11px] font-mono font-bold text-violet-700 hover:bg-violet-100"
                                >
                                  +8
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setItemQty(item.id, qty + 1)}
                                className="p-1.5 rounded-lg border border-fuchsia-200 bg-fuchsia-50 text-fuchsia-700 hover:bg-fuchsia-100"
                                aria-label={`Sumar ${item.name}`}
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleClose}
                    className="px-4 py-2 rounded-xl border-2 border-stone-200 bg-white text-xs font-bold text-stone-700 hover:bg-stone-50 transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-fuchsia-600 to-rose-600 text-white text-xs font-bold hover:from-fuchsia-700 hover:to-rose-700 disabled:opacity-60 transition-colors"
                  >
                    <Boxes className="w-4 h-4" />
                    <span>
                      {saving
                        ? 'Guardando...'
                        : editingPkg
                          ? 'Guardar cambios'
                          : 'Guardar paquete'}
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>
        </form>
      )}

      {/* Package Cards Grid or Friendly Empty State */}
      {packages.length === 0 ? (
        <div className="bg-white border-2 border-fuchsia-200/80 rounded-3xl px-6 py-16 text-center space-y-4 shadow-xs bg-gradient-to-b from-white via-fuchsia-50/40 to-amber-50/40">
          <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-fuchsia-500 via-pink-500 to-amber-400 text-white flex items-center justify-center mx-auto shadow-sm">
            <Boxes className="w-8 h-8" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h3 className="font-display text-lg font-extrabold text-stone-900">
              Aún no has creado paquetes
            </h3>
            <p className="text-sm text-stone-600 leading-relaxed">
              Arma tus propios combos (por ejemplo, paquetes de 6 u 8 sillas, mesa con sillas o fiesta completa con brincabrinca y carpa) con el precio que tú definas.
            </p>
          </div>
          {isAdmin ? (
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={openNewForm}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-fuchsia-600 to-rose-600 text-white text-sm font-bold hover:from-fuchsia-700 hover:to-rose-700 transition-colors shadow-sm"
              >
                <Boxes className="w-4 h-4" />
                <span>Crear mi primer paquete</span>
              </button>
              {inventory.length === 0 && (
                <button
                  type="button"
                  onClick={onGoToAddArticle}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl border-2 border-teal-300 bg-teal-50 text-teal-800 text-sm font-bold hover:bg-teal-100 transition-colors"
                >
                  <PackagePlus className="w-4 h-4" />
                  <span>Agregar artículos primero</span>
                </button>
              )}
            </div>
          ) : (
            <p className="text-xs font-semibold text-fuchsia-800">
              Pide al administrador que cree los paquetes disponibles.
            </p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {packages.map((pkg, idx) => {
            const theme = CARD_THEMES[idx % CARD_THEMES.length];
            const individualSum = getIndividualSum(pkg);
            const savings = individualSum > pkg.price ? individualSum - pkg.price : 0;

            return (
              <article
                key={pkg.id}
                className={`bg-white border-2 ${theme.border} rounded-3xl overflow-hidden shadow-xs flex flex-col justify-between`}
              >
                <div>
                  <div className={`px-5 py-4 bg-gradient-to-r ${theme.header} text-white`}>
                    <h3 className="font-display text-base font-extrabold leading-snug">
                      {pkg.name}
                    </h3>
                    {pkg.description && (
                      <p className="text-xs text-white/90 mt-1 leading-relaxed">
                        {pkg.description}
                      </p>
                    )}
                  </div>

                  <div className="p-5 space-y-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-bold text-stone-500 uppercase tracking-wide">
                          Precio del paquete
                        </p>
                        <p className={`font-mono text-2xl font-extrabold tabular-nums ${theme.priceText}`}>
                          {formatCurrency(pkg.price)}
                        </p>
                      </div>
                      {savings > 0 && (
                        <span className="text-xs font-bold text-emerald-700 text-right tabular-nums">
                          Ahorra {formatCurrency(savings)}
                        </span>
                      )}
                    </div>

                    <div className={`rounded-2xl p-3.5 ${theme.accentBg} space-y-1.5`}>
                      <p className="text-[11px] font-bold text-stone-600">Incluye:</p>
                      <ul className="space-y-1 text-xs text-stone-800">
                        {pkg.items.map((line) => (
                          <li key={line.itemId} className="flex items-center justify-between gap-2">
                            <span className="font-medium truncate">{line.name}</span>
                            <span className="font-mono font-extrabold text-stone-900 tabular-nums shrink-0">
                              ×{line.quantity}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>

                {isAdmin && (
                  <div className="px-5 py-3.5 border-t border-stone-100 flex items-center justify-end gap-2 bg-stone-50/50">
                    <button
                      type="button"
                      onClick={() => openEditForm(pkg)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-violet-200 bg-violet-50 text-xs font-bold text-violet-800 hover:bg-violet-100 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Editar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestDeletePackage(pkg)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-rose-300 bg-rose-50 text-xs font-bold text-rose-700 hover:bg-rose-600 hover:text-white transition-colors whitespace-nowrap shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Eliminar</span>
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
