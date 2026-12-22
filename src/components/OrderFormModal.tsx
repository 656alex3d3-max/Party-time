import React, { useEffect, useMemo, useState } from 'react';
import { AlarmClock, Boxes, Minus, PackagePlus, Plus, X } from 'lucide-react';
import { InventoryItem, RentalLineItem, RentalOrder, RentalPackage } from '../types/rental';
import { addDays, formatCurrency, getReservedQuantitiesOnDate, toLocalDateString } from '../utils/dateUtils';

interface OrderFormModalProps {
  open: boolean;
  onClose: () => void;
  inventory: InventoryItem[];
  packages: RentalPackage[];
  orders: RentalOrder[];
  defaultDate?: string;
  editingOrder?: RentalOrder | null;
  onGoToInventory?: () => void;
  onSave: (
    orderData: Omit<
      RentalOrder,
      'id' | 'folio' | 'createdAt' | 'alarmAckAt' | 'alarmSnoozedUntil'
    >,
    existingId?: string
  ) => void;
}

export const OrderFormModal: React.FC<OrderFormModalProps> = ({
  open,
  onClose,
  inventory,
  packages,
  orders,
  defaultDate,
  editingOrder,
  onGoToInventory,
  onSave,
}) => {
  const today = toLocalDateString(new Date());
  const initialDate = defaultDate || addDays(today, 1);

  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [eventType, setEventType] = useState('Fiesta familiar');
  const [address, setAddress] = useState('');
  const [deliveryDate, setDeliveryDate] = useState(initialDate);
  const [deliveryTime, setDeliveryTime] = useState('10:00');
  const [pickupDate, setPickupDate] = useState(addDays(initialDate, 1));
  const [pickupTime, setPickupTime] = useState('11:00');
  const [depositAmount, setDepositAmount] = useState(0);
  const [notes, setNotes] = useState('');
  const [alarmEnabled, setAlarmEnabled] = useState(true);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [customPrices, setCustomPrices] = useState<Record<string, number>>({});
  const [manualTotalOverride, setManualTotalOverride] = useState<number | null>(null);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!open) return;
    setFormError('');

    const basePrices: Record<string, number> = {};
    inventory.forEach((it) => {
      basePrices[it.id] = it.unitPrice;
    });

    if (editingOrder) {
      setClientName(editingOrder.clientName);
      setClientPhone(editingOrder.clientPhone);
      setEventType(editingOrder.eventType);
      setAddress(editingOrder.address);
      setDeliveryDate(editingOrder.deliveryDate);
      setDeliveryTime(editingOrder.deliveryTime);
      setPickupDate(editingOrder.pickupDate);
      setPickupTime(editingOrder.pickupTime);
      setDepositAmount(editingOrder.depositAmount);
      setNotes(editingOrder.notes);
      setAlarmEnabled(editingOrder.alarmEnabled);
      const qMap: Record<string, number> = {};
      editingOrder.items.forEach((it) => {
        qMap[it.itemId] = it.quantity;
        basePrices[it.itemId] = it.unitPrice;
      });
      setQuantities(qMap);
      setCustomPrices(basePrices);
      const sumItems = editingOrder.items.reduce(
        (acc, it) => acc + it.quantity * it.unitPrice,
        0
      );
      setManualTotalOverride(
        editingOrder.totalAmount !== sumItems ? editingOrder.totalAmount : null
      );
    } else {
      const startDate = defaultDate || addDays(today, 1);
      setClientName('');
      setClientPhone('');
      setEventType('Fiesta familiar');
      setAddress('');
      setDeliveryDate(startDate);
      setDeliveryTime('10:00');
      setPickupDate(addDays(startDate, 1));
      setPickupTime('11:00');
      setDepositAmount(0);
      setNotes('');
      setAlarmEnabled(true);
      setQuantities({});
      setCustomPrices(basePrices);
      setManualTotalOverride(null);
    }
  }, [open, editingOrder, defaultDate, today, inventory]);

  const reservedOnDate = useMemo(
    () => getReservedQuantitiesOnDate(orders, deliveryDate, editingOrder?.id),
    [orders, deliveryDate, editingOrder?.id]
  );

  const selectedItems: RentalLineItem[] = useMemo(() => {
    return inventory
      .filter((item) => (quantities[item.id] || 0) > 0)
      .map((item) => ({
        itemId: item.id,
        name: item.name,
        quantity: quantities[item.id] || 0,
        unitPrice: customPrices[item.id] ?? item.unitPrice,
      }));
  }, [inventory, quantities, customPrices]);

  const calculatedTotal = useMemo(
    () => selectedItems.reduce((acc, it) => acc + it.quantity * it.unitPrice, 0),
    [selectedItems]
  );

  const effectiveTotal = manualTotalOverride !== null ? manualTotalOverride : calculatedTotal;

  if (!open) return null;

  const setItemQty = (itemId: string, val: number) => {
    const clean = Math.max(0, Math.floor(Number.isNaN(val) ? 0 : val));
    setQuantities((prev) => ({ ...prev, [itemId]: clean }));
    setManualTotalOverride(null);
  };

  const setItemPrice = (itemId: string, val: number) => {
    const clean = Math.max(0, Number.isNaN(val) ? 0 : val);
    setCustomPrices((prev) => ({ ...prev, [itemId]: clean }));
    setManualTotalOverride(null);
  };

  const primaryChairItem = inventory.find((it) => it.category === 'sillas');
  const primaryTableItem = inventory.find((it) => it.category === 'mesas');

  const addQuickPackage = (addSillas: number, addMesas: number) => {
    setQuantities((prev) => {
      const next = { ...prev };
      if (primaryChairItem && addSillas > 0) {
        next[primaryChairItem.id] = (next[primaryChairItem.id] || 0) + addSillas;
      }
      if (primaryTableItem && addMesas > 0) {
        next[primaryTableItem.id] = (next[primaryTableItem.id] || 0) + addMesas;
      }
      return next;
    });
    setManualTotalOverride(null);
  };

  const applyCustomPackage = (pkg: RentalPackage) => {
    const nextQty = { ...quantities };
    let pkgIndividualSum = 0;
    for (const line of pkg.items) {
      nextQty[line.itemId] = (nextQty[line.itemId] || 0) + line.quantity;
      const inv = inventory.find((i) => i.id === line.itemId);
      const unit = inv ? (customPrices[inv.id] ?? inv.unitPrice) : 0;
      pkgIndividualSum += unit * line.quantity;
    }
    setQuantities(nextQty);
    if (pkg.price !== pkgIndividualSum) {
      const prevTotal = manualTotalOverride !== null ? manualTotalOverride : calculatedTotal;
      setManualTotalOverride(Math.max(0, prevTotal + pkg.price));
    } else {
      setManualTotalOverride(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim()) {
      setFormError('Ingresa el nombre del cliente.');
      return;
    }
    if (!address.trim()) {
      setFormError('Ingresa la dirección de entrega.');
      return;
    }
    if (selectedItems.length === 0) {
      setFormError('Agrega al menos un artículo o paquete a la renta.');
      return;
    }
    if (pickupDate < deliveryDate) {
      setFormError('La fecha de recolección no puede ser anterior a la de entrega.');
      return;
    }

    onSave(
      {
        clientName: clientName.trim(),
        clientPhone: clientPhone.trim() || 'Sin teléfono',
        eventType: eventType.trim() || 'Evento social',
        address: address.trim(),
        deliveryDate,
        deliveryTime,
        pickupDate,
        pickupTime,
        items: selectedItems,
        totalAmount: effectiveTotal,
        depositAmount: Math.max(0, Math.min(effectiveTotal, depositAmount)),
        status: editingOrder ? editingOrder.status : 'pendiente',
        notes: notes.trim(),
        alarmEnabled,
      },
      editingOrder?.id
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-stone-900/45 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-order-title"
        className="relative z-10 w-full max-w-3xl max-h-[92vh] bg-white border border-rose-200 rounded-2xl flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-rose-200/70 flex items-center justify-between gap-4 bg-gradient-to-r from-rose-600 via-pink-600 to-amber-500 text-white">
          <div>
            <h2 id="modal-order-title" className="font-display text-lg font-bold text-white">
              {editingOrder ? `Editar renta ${editingOrder.folio}` : 'Agendar nueva renta — Party Time'}
            </h2>
            <p className="text-xs text-rose-50">
              Puedes editar el precio unitario de cada artículo o ajustar el total final de la renta.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-white/90 hover:bg-white/20 transition-colors"
            aria-label="Cerrar formulario"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {formError}
            </div>
          )}

          {/* Client details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="client-name" className="block text-xs font-semibold text-stone-700 mb-1">
                Nombre del cliente *
              </label>
              <input
                id="client-name"
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Ej. Sofía Ramírez"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-rose-500/25 focus:border-rose-500"
              />
            </div>

            <div>
              <label htmlFor="client-phone" className="block text-xs font-semibold text-stone-700 mb-1">
                Teléfono / WhatsApp
              </label>
              <input
                id="client-phone"
                type="tel"
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="Ej. 55 1234 5678"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 font-mono text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-rose-500/25 focus:border-rose-500"
              />
            </div>

            <div>
              <label htmlFor="event-type" className="block text-xs font-semibold text-stone-700 mb-1">
                Tipo de evento
              </label>
              <input
                id="event-type"
                type="text"
                value={eventType}
                onChange={(e) => setEventType(e.target.value)}
                placeholder="Cumpleaños, Posada, Bautizo, Reunión..."
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-rose-500/25 focus:border-rose-500"
              />
            </div>

            <div>
              <label htmlFor="event-address" className="block text-xs font-semibold text-stone-700 mb-1">
                Dirección de entrega *
              </label>
              <input
                id="event-address"
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Calle, número, colonia y referencias"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-rose-500/25 focus:border-rose-500"
              />
            </div>
          </div>

          {/* Dates & Times */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-stone-100">
            <div>
              <label htmlFor="delivery-date" className="block text-xs font-semibold text-stone-700 mb-1">
                Fecha de entrega *
              </label>
              <input
                id="delivery-date"
                type="date"
                required
                value={deliveryDate}
                onChange={(e) => {
                  const newDate = e.target.value;
                  setDeliveryDate(newDate);
                  if (pickupDate < newDate) {
                    setPickupDate(addDays(newDate, 1));
                  }
                }}
                className="w-full px-2.5 py-2 rounded-xl border border-stone-200 font-mono text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-rose-500/25 focus:border-rose-500"
              />
            </div>

            <div>
              <label htmlFor="delivery-time" className="block text-xs font-semibold text-stone-700 mb-1">
                Hora entrega
              </label>
              <input
                id="delivery-time"
                type="time"
                value={deliveryTime}
                onChange={(e) => setDeliveryTime(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border border-stone-200 font-mono text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-rose-500/25 focus:border-rose-500"
              />
            </div>

            <div>
              <label htmlFor="pickup-date" className="block text-xs font-semibold text-stone-700 mb-1">
                Fecha recolección
              </label>
              <input
                id="pickup-date"
                type="date"
                value={pickupDate}
                onChange={(e) => setPickupDate(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border border-stone-200 font-mono text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-rose-500/25 focus:border-rose-500"
              />
            </div>

            <div>
              <label htmlFor="pickup-time" className="block text-xs font-semibold text-stone-700 mb-1">
                Hora recolección
              </label>
              <input
                id="pickup-time"
                type="time"
                value={pickupTime}
                onChange={(e) => setPickupTime(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border border-stone-200 font-mono text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-rose-500/25 focus:border-rose-500"
              />
            </div>
          </div>

          {/* Quick Packages + Equipment Selector with Editable Unit Prices */}
          <div className="space-y-3 pt-2 border-t border-stone-100">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-stone-900">
                Paquetes de sillas (6 y 8), mesas grandes, equipo y precios editables
              </h3>
              <span className="text-xs font-medium text-teal-700">
                Disponibilidad para el {deliveryDate}
              </span>
            </div>

            {inventory.length === 0 ? (
              <div className="p-6 rounded-2xl border-2 border-dashed border-teal-300 bg-gradient-to-br from-teal-50/70 via-white to-amber-50/60 text-center space-y-3">
                <div className="w-11 h-11 rounded-2xl bg-teal-600 text-white flex items-center justify-center mx-auto">
                  <PackagePlus className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-stone-900">
                    Aún no tienes artículos en tu inventario
                  </p>
                  <p className="text-xs text-stone-600 mt-1">
                    Primero agrega tus propias sillas, mesas, brincabrincas, calentones o carpas para poder incluirlos en la renta.
                  </p>
                </div>
                {onGoToInventory && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onGoToInventory();
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold hover:bg-teal-700 transition-colors"
                  >
                    <PackagePlus className="w-4 h-4" />
                    <span>Ir a agregar inventario</span>
                  </button>
                )}
              </div>
            ) : (
              <>
                {packages.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold text-fuchsia-800 flex items-center gap-1.5">
                      <Boxes className="w-3.5 h-3.5" />
                      <span>Tus paquetes guardados (toca para agregar):</span>
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      {packages.map((pkg) => (
                        <button
                          key={pkg.id}
                          type="button"
                          onClick={() => applyCustomPackage(pkg)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-fuchsia-300 bg-fuchsia-50 text-fuchsia-900 text-xs font-bold hover:bg-fuchsia-600 hover:text-white transition-colors whitespace-nowrap"
                          title={pkg.items.map((l) => `${l.quantity}× ${l.name}`).join(', ')}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{pkg.name}</span>
                          <span className="font-mono opacity-85">({formatCurrency(pkg.price)})</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {(primaryChairItem || primaryTableItem) && (
                  <div className="flex flex-wrap items-center gap-2">
                    {primaryChairItem && (
                      <>
                        <button
                          type="button"
                          onClick={() => addQuickPackage(6, 0)}
                          className="px-3 py-1.5 rounded-xl border border-violet-200 bg-violet-100/70 text-violet-800 text-xs font-semibold hover:bg-violet-200/70 transition-colors whitespace-nowrap"
                        >
                          + Paquete 6 sillas
                        </button>
                        <button
                          type="button"
                          onClick={() => addQuickPackage(8, 0)}
                          className="px-3 py-1.5 rounded-xl border border-violet-200 bg-violet-100/70 text-violet-800 text-xs font-semibold hover:bg-violet-200/70 transition-colors whitespace-nowrap"
                        >
                          + Paquete 8 sillas
                        </button>
                      </>
                    )}
                    {primaryChairItem && primaryTableItem && (
                      <>
                        <button
                          type="button"
                          onClick={() => addQuickPackage(6, 1)}
                          className="px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-100/70 text-rose-800 text-xs font-semibold hover:bg-rose-200/70 transition-colors whitespace-nowrap"
                        >
                          + 1 Mesa y 6 sillas
                        </button>
                        <button
                          type="button"
                          onClick={() => addQuickPackage(8, 1)}
                          className="px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-100/70 text-rose-800 text-xs font-semibold hover:bg-rose-200/70 transition-colors whitespace-nowrap"
                        >
                          + 1 Mesa y 8 sillas
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setQuantities({});
                        setManualTotalOverride(null);
                      }}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold text-stone-500 hover:text-stone-800 hover:bg-stone-100 transition-colors whitespace-nowrap"
                    >
                      Limpiar todo
                    </button>
                  </div>
                )}

                <div className="border border-stone-200 rounded-xl divide-y divide-stone-100">
                  {inventory.map((item) => {
                const qty = quantities[item.id] || 0;
                const unitPrice = customPrices[item.id] ?? item.unitPrice;
                const alreadyReserved = reservedOnDate[item.id] || 0;
                const available = Math.max(0, item.totalStock - alreadyReserved);
                const exceeds = qty > available;
                const isChairs = item.category === 'sillas';

                return (
                  <div
                    key={item.id}
                    className="px-3.5 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-stone-900">{item.name}</p>
                      <p className="text-[11px] text-stone-500 tabular-nums mt-0.5">
                        <span className={exceeds ? 'text-rose-600 font-bold' : 'text-teal-700 font-semibold'}>
                          {available} disponibles
                        </span>
                        {qty > 0 && (
                          <>
                            {' · '}
                            <span className="font-mono font-semibold text-stone-700">
                              Subtotal: {formatCurrency(qty * unitPrice)}
                            </span>
                          </>
                        )}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {/* Editable Unit Price */}
                      <div className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-amber-200 bg-amber-50/70">
                        <span className="text-[11px] font-semibold text-amber-800">$</span>
                        <input
                          type="number"
                          min={0}
                          step={5}
                          value={unitPrice}
                          onChange={(e) => setItemPrice(item.id, Number(e.target.value))}
                          aria-label={`Precio unitario de ${item.name}`}
                          className="w-16 bg-transparent font-mono text-xs font-bold text-stone-900 text-right tabular-nums focus:outline-none"
                        />
                        <span className="text-[10px] text-amber-800">c/u</span>
                      </div>

                      {/* Quantity Controls */}
                      <div className="flex items-center gap-1">
                        {isChairs ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setItemQty(item.id, qty - 8)}
                              className="px-2 py-1 rounded-lg border border-stone-200 text-[11px] font-mono font-semibold text-stone-600 hover:bg-stone-100"
                              title="Restar paquete de 8 sillas"
                            >
                              -8
                            </button>
                            <button
                              type="button"
                              onClick={() => setItemQty(item.id, qty - 6)}
                              className="px-2 py-1 rounded-lg border border-stone-200 text-[11px] font-mono font-semibold text-stone-600 hover:bg-stone-100"
                              title="Restar paquete de 6 sillas"
                            >
                              -6
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setItemQty(item.id, qty - 1)}
                            className="px-2 py-1 rounded-lg border border-stone-200 text-xs text-stone-600 hover:bg-stone-100"
                            title="Restar 1"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                        )}

                        <input
                          type="number"
                          min={0}
                          value={qty}
                          onChange={(e) => setItemQty(item.id, Number(e.target.value))}
                          aria-label={`Cantidad de ${item.name}`}
                          className={`w-14 px-2 py-1 rounded-lg border font-mono text-xs text-center tabular-nums ${
                            exceeds
                              ? 'border-rose-300 bg-rose-50 text-rose-700'
                              : 'border-stone-200 text-stone-900'
                          }`}
                        />

                        {isChairs ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setItemQty(item.id, qty + 6)}
                              className="px-2 py-1 rounded-lg border border-violet-200 bg-violet-50 text-[11px] font-mono font-bold text-violet-700 hover:bg-violet-100"
                              title="Sumar paquete de 6 sillas"
                            >
                              +6
                            </button>
                            <button
                              type="button"
                              onClick={() => setItemQty(item.id, qty + 8)}
                              className="px-2 py-1 rounded-lg border border-violet-200 bg-violet-50 text-[11px] font-mono font-bold text-violet-700 hover:bg-violet-100"
                              title="Sumar paquete de 8 sillas"
                            >
                              +8
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setItemQty(item.id, qty + 1)}
                            className="px-2 py-1 rounded-lg border border-teal-200 bg-teal-50 text-xs text-teal-700 hover:bg-teal-100"
                            title="Sumar 1"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
                </div>
              </>
            )}
          </div>

          {/* Payment & Alarm Toggle */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-stone-100">
            <div>
              <label htmlFor="total-amount-edit" className="block text-xs font-semibold text-stone-700 mb-1">
                Total final editable (MXN)
              </label>
              <input
                id="total-amount-edit"
                type="number"
                min={0}
                value={effectiveTotal}
                onChange={(e) => {
                  const val = Math.max(0, Number(e.target.value) || 0);
                  setManualTotalOverride(val);
                }}
                className="w-full px-3 py-2 rounded-xl border border-violet-200 bg-violet-50/40 font-mono text-sm font-bold text-stone-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-violet-500/25 focus:border-violet-500"
              />
            </div>

            <div>
              <label htmlFor="deposit-amount" className="block text-xs font-semibold text-stone-700 mb-1">
                Anticipo recibido (MXN)
              </label>
              <input
                id="deposit-amount"
                type="number"
                min={0}
                max={effectiveTotal}
                value={depositAmount}
                onChange={(e) => setDepositAmount(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 font-mono text-sm text-stone-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-rose-500/25 focus:border-rose-500"
              />
            </div>

            <div className="flex items-end">
              <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-amber-200 bg-amber-50/80 w-full cursor-pointer">
                <input
                  type="checkbox"
                  checked={alarmEnabled}
                  onChange={(e) => setAlarmEnabled(e.target.checked)}
                  className="rounded border-amber-400 text-amber-600 focus:ring-amber-500"
                />
                <AlarmClock className="w-4 h-4 text-amber-700 shrink-0" />
                <span className="text-xs font-semibold text-amber-950">
                  Alarma 1 día antes
                </span>
              </label>
            </div>
          </div>

          <div>
            <label htmlFor="order-notes" className="block text-xs font-semibold text-stone-700 mb-1">
              Notas de acceso, instalación o paquetes
            </label>
            <textarea
              id="order-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. Paquetes de 8 sillas, punto de luz para brincabrinca castillo, ubicación de carpa 6×3m..."
              className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-rose-500/25 focus:border-rose-500"
            />
          </div>

          <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-sm tabular-nums">
              <span className="text-stone-600 font-medium">Total a cobrar: </span>
              <span className="font-mono text-lg font-extrabold text-stone-900">
                {formatCurrency(effectiveTotal)}
              </span>
              <span className="text-xs text-amber-900 font-semibold ml-2">
                (Saldo al entregar: {formatCurrency(Math.max(0, effectiveTotal - depositAmount))})
              </span>
            </div>

            <div className="flex items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-stone-200 bg-white text-sm font-semibold text-stone-700 hover:bg-stone-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 transition-colors"
              >
                {editingOrder ? 'Guardar cambios' : 'Agendar renta'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
