import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useServerData } from '../../hooks/useServerData';
import { generateIdempotencyKey, getReadableErrorMessage } from '../../services/apiClient';
import { businessApi, type CorrectionInput, type CorrectionPreview, type CostChange } from '../../services/businessApi';
import { money } from '../../utils/business';
import { formatDateTime } from '../../utils/dateFormat';
import { formatQuantityWithUnit } from '../../utils/orderItems';
import { ErrorRetryBanner } from '../ApiStateNotice';
import { Pager } from '../Pager';
import { ListRowSkeleton } from '../Skeleton';
import { Empty, field, Modal, muted, softButton, tone } from './ui';

const CHANGE_LABELS: Record<CostChange['kind'], string> = {
  initial: 'Birinchi tannarx kiritildi',
  stock: 'Ombordagi qoldiq narxi o‘zgardi (eski savdolarga tegmagan)',
  sales: 'O‘tgan savdolar tannarxi tuzatildi',
  undo: 'Tuzatish bekor qilindi',
};

/**
 * O‘tgan savdo tannarxi faqat egasi tanlagan cheklarda, natijasini ko‘rib tasdiqlagandan keyin
 * o‘zgaradi. Har bir o‘zgarish tarixda qoladi va bekor qilinadi.
 */
export const CostCorrection: React.FC<{
  storeId: number;
  productId: number;
  name: string | null;
  from: string;
  to: string;
  onClose: () => void;
  onChanged: () => void;
}> = ({ storeId, productId, name, from, to, onClose, onChanged }) => {
  const { askConfirm, showToast } = useApp();
  const key = `${storeId}:${productId}:${from}:${to}`;
  const lines = useServerData(
    key,
    (signal) => businessApi.correctionLines(storeId, { product_id: productId, from, to }, signal),
    { errorText: 'Savdolarni yuklab bo‘lmadi' }
  );
  const [page, setPage] = useState(1);
  const history = useServerData(
    `${key}:${page}`,
    (signal) => businessApi.costHistory(storeId, { product_id: productId, page, limit: 10 }, signal),
    { errorText: 'Tarixni yuklab bo‘lmadi', scope: key }
  );
  const [picked, setPicked] = useState<string[]>([]);
  const [cost, setCost] = useState('');
  const [reason, setReason] = useState('');
  const [shown, setShown] = useState<{ input: CorrectionInput; result: CorrectionPreview; key: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const items = lines.data?.items ?? [];
  const unit = lines.data?.product.sale_unit;
  const value = Number(cost.replace(/\s+/g, '').replace(',', '.'));
  // Har qanday o‘zgarishdan keyin natijani qaytadan ko‘rish kerak.
  const edit = (apply: () => void) => {
    apply();
    setShown(null);
  };

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    try {
      await work();
    } catch (err) {
      setShown(null);
      lines.reload();
      showToast(getReadableErrorMessage(err, 'Amalni bajarib bo‘lmadi'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const preview = () =>
    run(async () => {
      const input = { product_id: productId, from, to, lines: picked, unit_cost: value };
      setShown({ input, result: await businessApi.previewCorrection(storeId, input), key: generateIdempotencyKey() });
    });

  const done = (text: string) => {
    showToast(text, 'check_circle');
    setShown(null);
    setPicked([]);
    setReason('');
    lines.reload();
    history.reload();
    onChanged();
  };

  const apply = async () => {
    if (!shown) return;
    const yes = await askConfirm({
      title: 'O‘tgan savdolar tannarxi o‘zgartirilsinmi?',
      rows: [
        { label: 'Mahsulot', value: name ?? 'Nomsiz mahsulot' },
        { label: 'Savdo qatorlari', value: `${shown.result.lines_count} ta` },
        { label: 'Yangi tannarx', value: `${money(shown.input.unit_cost)} so‘m` },
        { label: 'Foyda o‘zgarishi', value: `${money(shown.result.profit_change)} so‘m` },
      ],
      text: 'Shu davrning foyda hisobotlari o‘zgaradi. O‘zgarish tarixda qoladi va uni bekor qilish mumkin.',
      confirmLabel: 'Tuzatish',
    });
    if (!yes) return;
    await run(async () => {
      await businessApi.applyCorrection(
        storeId,
        { ...shown.input, token: shown.result.token, reason: reason.trim() },
        shown.key
      );
      done('Tannarx tuzatildi');
    });
  };

  const undo = async (change: CostChange) => {
    const yes = await askConfirm({
      title: 'Tuzatish bekor qilinsinmi?',
      rows: [{ label: 'Savdo qatorlari', value: `${change.lines_count} ta` }],
      text: 'Shu savdolarga oldingi tannarxi qaytariladi.',
      confirmLabel: 'Bekor qilish',
      cancelLabel: 'Yopish',
    });
    if (!yes) return;
    await run(async () => {
      await businessApi.undoCorrection(storeId, change.id, 'Egasi bekor qildi');
      done('Oldingi tannarx qaytarildi');
    });
  };

  return (
    <Modal title={`Tannarx: ${name ?? 'Nomsiz mahsulot'}`} note={`${from.split('-').reverse().join('.')} – ${to.split('-').reverse().join('.')}`} onClose={onClose}>
      <p className={`text-xs ${muted}`}>
        Savdo tannarxi sotilgan paytda yozib qo‘yiladi va o‘zi hech qachon bugungi narxga almashmaydi. Xato bo‘lsa,
        qaysi cheklarni va qaysi tannarxga tuzatishni o‘zingiz tanlaysiz.
      </p>
      {lines.error && <ErrorRetryBanner message={lines.error} onRetry={lines.reload} />}
      {lines.isLoading && !lines.data && <ListRowSkeleton rows={3} />}
      {lines.data && (
        <>
          <p className="text-xs tabular-nums">
            Hozirgi sotuv narxi: <b>{money(lines.data.product.price)}</b> · ombordagi hozirgi tannarx:{' '}
            <b>{lines.data.product.current_cost === null ? 'yo‘q' : money(lines.data.product.current_cost)}</b>
          </p>
          {!items.length && <Empty>Bu davrda shu mahsulot sotilmagan.</Empty>}
          {items.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs tabular-nums whitespace-nowrap">
                <thead className={muted}>
                  <tr>
                    <th className="py-2 text-left">
                      <input
                        type="checkbox"
                        aria-label="Hammasini tanlash"
                        className="w-4 h-4 cursor-pointer"
                        checked={picked.length === items.length}
                        onChange={(e) => edit(() => setPicked(e.target.checked ? items.map((i) => i.line) : []))}
                      />
                    </th>
                    {['Chek', 'Vaqti', 'Miqdor', 'Qaytgan', 'Narxi', '1 birlik tannarxi'].map((h, i) => (
                      <th key={h} className={`py-2 pl-3 font-medium ${i > 1 ? 'text-right' : 'text-left'}`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-container dark:divide-slate-800">
                  {items.map((i) => (
                    <tr key={i.line}>
                      <td className="py-2">
                        <input
                          type="checkbox"
                          aria-label={`${i.number} ni tanlash`}
                          className="w-4 h-4 cursor-pointer"
                          checked={picked.includes(i.line)}
                          onChange={(e) =>
                            edit(() => setPicked(e.target.checked ? [...picked, i.line] : picked.filter((x) => x !== i.line)))
                          }
                        />
                      </td>
                      <td className="pl-3">{i.number}</td>
                      <td className="pl-3">{formatDateTime(i.sold_at)}</td>
                      <td className="pl-3 text-right">{formatQuantityWithUnit(i.quantity, unit)}</td>
                      <td className="pl-3 text-right">{i.returned_quantity ? formatQuantityWithUnit(i.returned_quantity, unit) : '—'}</td>
                      <td className="pl-3 text-right">{money(i.price)}</td>
                      <td className={`pl-3 text-right font-bold ${i.warnings.length ? 'text-rose-600 dark:text-rose-400' : ''}`}>
                        {i.unit_cost === null ? 'kiritilmagan' : money(i.unit_cost)}
                        {i.warnings.length > 0 && ' (shubhali)'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {items.length > 0 && (
            <div className="grid sm:grid-cols-[180px_1fr_auto] gap-2 items-end">
              <label className="text-xs space-y-1">
                <span className={muted}>1 birlikning to‘g‘ri tannarxi</span>
                <input inputMode="decimal" value={cost} onChange={(e) => edit(() => setCost(e.target.value))} placeholder="Masalan: 13000" className={`${field} w-full`} />
              </label>
              <label className="text-xs space-y-1">
                <span className={muted}>Sababi (tarixda qoladi)</span>
                <input value={reason} maxLength={1000} onChange={(e) => setReason(e.target.value)} placeholder="Masalan: 10 talik qadoq narxi yozilgan" className={`${field} w-full`} />
              </label>
              <button type="button" className={softButton} disabled={busy || !picked.length || !(value > 0)} onClick={() => void preview()}>
                Natijani ko‘rish ({picked.length})
              </button>
            </div>
          )}
          {shown && (
            <div className="p-3 rounded-xl border border-amber-300 dark:border-amber-800 text-xs space-y-2 tabular-nums">
              <p>
                {shown.result.lines_count} ta savdo qatori {money(shown.input.unit_cost)} so‘mlik tannarxga o‘tadi. Foyda{' '}
                <b className={tone(shown.result.profit_change)}>{money(shown.result.profit_change)} so‘m</b> ga o‘zgaradi.
                {shown.result.newly_priced_count > 0 &&
                  ` ${shown.result.newly_priced_count} ta qator ilgari tannarxsiz edi: endi u ham foyda hisobiga kiradi.`}
              </p>
              <p className={muted}>Hali hech narsa o‘zgarmadi.</p>
              <button
                type="button"
                disabled={busy || reason.trim().length < 3}
                onClick={() => void apply()}
                className="h-10 px-4 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer disabled:opacity-40"
              >
                {reason.trim().length < 3 ? 'Avval sababini yozing' : 'Tuzatishni tasdiqlash'}
              </button>
            </div>
          )}
        </>
      )}
      <div>
        <h4 className="text-sm font-bold">Tannarx o‘zgarishlari tarixi</h4>
        {history.error && <ErrorRetryBanner message={history.error} onRetry={history.reload} />}
        {history.data && !history.data.items.length && <Empty>Hali o‘zgarish yozilmagan.</Empty>}
        <ul className="divide-y divide-surface-container dark:divide-slate-800">
          {history.data?.items.map((c) => (
            <li key={c.id} className="py-2.5 text-xs flex items-start justify-between gap-3">
              <span className="min-w-0 tabular-nums">
                <b className="block">{CHANGE_LABELS[c.kind]}</b>
                <span className="block">
                  {c.old_cost === null ? 'har xil yoki yo‘q' : money(c.old_cost)} → {c.new_cost === null ? 'oldingi holat' : money(c.new_cost)}
                  {c.lines_count > 0 && ` · ${c.lines_count} ta savdo`}
                </span>
                <span className={`block break-words ${muted}`}>
                  {formatDateTime(c.created_at)}
                  {c.created_by && ` · ${c.created_by}`}
                  {c.reason && ` · ${c.reason}`}
                  {c.undone && ' · bekor qilingan'}
                </span>
              </span>
              {c.can_undo && (
                <button type="button" disabled={busy} className={softButton} onClick={() => void undo(c)}>
                  Bekor qilish
                </button>
              )}
            </li>
          ))}
        </ul>
        <Pager info={history.data?.pagination} onPage={setPage} disabled={history.isLoading} />
      </div>
    </Modal>
  );
};
