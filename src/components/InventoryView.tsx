import React, { useMemo, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { InventoryItem, ItemCategory, RentalOrder, UserRole } from '../types/rental';
import { formatCurrency, getReservedQuantitiesOnDate, toLocalDateString } from '../utils/dateUtils';

interface InventoryViewProps {
  inventory: InventoryItem[];
  orders: RentalOrder[];
  userRole: UserRole;
  onUpdateStock: (itemId: string, newTotalStock: number) => void;
  onUpdatePrice: (itemId: string, newUnitPrice: number) => void;
}

type CategoryFilter = 'todas' | ItemCategory;

const CATEGORY_LABELS: Record<ItemCategory, string> = {
  sillas: 'Sillas (paq. 6 y 8)',
  mesas: 'Mesas (8 personas)',
  brincabrincas: 'Brincabrincas',
  calentones: 'Calentones',
  carpas: 'Carpas 6×3 m',
};

const CATEGORY_ROW_ACCENT: Record<ItemCategory, string> = {
  sillas: 'text-violet-700',
  mesas: 'text-rose-700',
  brincabrincas: 'text-amber-700',
  calentones: 'text-orange-700',
  carpas: 'text-teal-700',
};

export const InventoryView: React.FC<InventoryViewProps> = ({
  inventory,
  orders,
  userRole,
  onUpdateStock,
  onUpdatePrice,
}) => {
  const [checkDate, setCheckDate] = useState(() => toLocalDateString(new Date()));
  const [category, setCategory] = useState<CategoryFilter>('todas');
  const isAdmin = userRole === 'admin';

  const reservedMap = useMemo(
    () => getReservedQuantitiesOnDate(orders, checkDate),
    [orders, checkDate]
  );

  const visibleItems = useMemo(() => {
    if (category === 'todas') return inventory;
    return inventory.filter((item) => item.category === category);
  }, [inventory, category]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-gradient-to-r from-teal-50/80 via-white to-violet-50/70 border border-teal-200/80 rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="inventory-date" className="text-sm font-bold text-stone-800">
            Disponibilidad para el día:
          </label>
          <input
            id="inventory-date"
            type="date"
            value={checkDate}
            onChange={(e) => setCheckDate(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-teal-200 bg-white font-mono text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-teal-500"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-teal-100/60 rounded-xl overflow-x-auto">
          {(
            [
              { id: 'todas', label: 'Todo' },
              { id: 'sillas', label: 'Sillas' },
              { id: 'mesas', label: 'Mesas' },
              { id: 'brincabrincas', label: 'Brincabrincas' },
              { id: 'calentones', label: 'Calentones' },
              { id: 'carpas', label: 'Carpas 6×3 m' },
            ] as Array<{ id: CategoryFilter; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                category === tab.id
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-teal-900 hover:bg-white/70'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-stone-200 bg-gradient-to-r from-teal-50/70 via-rose-50/40 to-amber-50/60 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold text-stone-700">
            {isAdmin
              ? 'Edita directamente el precio de renta o stock de cada artículo para actualizar todos los dispositivos.'
              : 'Consulta el inventario disponible y reservado para preparar las salidas del día.'}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50/90 text-xs font-semibold text-stone-600">
                <th className="py-3.5 px-5">Artículo de renta</th>
                <th className="py-3.5 px-4">Categoría</th>
                <th className="py-3.5 px-4 text-right whitespace-nowrap">
                  {isAdmin ? 'Precio editable (MXN)' : 'Tarifa base'}
                </th>
                <th className="py-3.5 px-4 text-right whitespace-nowrap">Reservados</th>
                <th className="py-3.5 px-4 text-right whitespace-nowrap">Disponibles</th>
                <th className="py-3.5 px-5 text-right whitespace-nowrap">Inventario total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 text-sm">
              {visibleItems.map((item) => {
                const reserved = reservedMap[item.id] || 0;
                const available = Math.max(0, item.totalStock - reserved);
                const lowStock = available <= Math.max(1, Math.ceil(item.totalStock * 0.15));
                const step = item.category === 'sillas' ? 6 : 1;

                return (
                  <tr key={item.id} className="hover:bg-teal-50/30 transition-colors">
                    <td className="py-4 px-5 min-w-[230px]">
                      <p className="font-bold text-stone-900">{item.name}</p>
                      <p className="text-xs text-stone-500 mt-0.5">{item.description}</p>
                    </td>
                    <td
                      className={`py-4 px-4 text-xs font-semibold whitespace-nowrap ${CATEGORY_ROW_ACCENT[item.category]}`}
                    >
                      {CATEGORY_LABELS[item.category]}
                    </td>
                    <td className="py-4 px-4 text-right whitespace-nowrap">
                      {isAdmin ? (
                        <div className="inline-flex items-center justify-end gap-1 rounded-xl border border-violet-200 bg-violet-50/50 px-2.5 py-1">
                          <span className="font-mono text-xs font-bold text-violet-700">$</span>
                          <input
                            type="number"
                            min={0}
                            step={5}
                            value={item.unitPrice}
                            onChange={(e) => {
                              const val = Math.max(0, Number(e.target.value) || 0);
                              onUpdatePrice(item.id, val);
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
                    <td className="py-4 px-5 text-right whitespace-nowrap">
                      {isAdmin ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateStock(item.id, Math.max(0, item.totalStock - step))
                            }
                            aria-label={`Reducir stock de ${item.name}`}
                            className="p-1.5 rounded-lg border border-stone-200 bg-white text-stone-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="font-mono text-xs font-bold text-stone-900 w-10 text-center tabular-nums">
                            {item.totalStock}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateStock(item.id, item.totalStock + step)}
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
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
