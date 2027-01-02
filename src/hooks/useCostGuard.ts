import { useApp } from '../context/AppContext';
import { businessApi } from '../services/businessApi';
import { formatSum } from '../data/seedData';

interface CostLine {
  name: string;
  product_id?: number;
  cost_price: number;
  selling_price?: number;
}

/** Shubhali tannarxni saqlashdan oldin so‘raydi. Qaror sotuvchida: narx o‘zi almashtirilmaydi. */
export function useCostGuard() {
  const { askConfirm } = useApp();
  return async (storeId: string, lines: CostLine[]): Promise<boolean> => {
    const priced = lines.filter((l) => l.cost_price > 0).slice(0, 200);
    if (!priced.length) return true;
    let found;
    try {
      found = await businessApi.checkCosts(
        storeId,
        priced.map(({ product_id, cost_price, selling_price }) => ({ product_id, cost_price, selling_price }))
      );
    } catch {
      // Tekshiruv ishlamasa kirim to‘xtab qolmasin.
      return true;
    }
    const doubtful = found.items.flatMap((item, i) => (item.warnings.length ? [{ ...item, name: priced[i].name, cost: priced[i].cost_price }] : []));
    if (!doubtful.length) return true;
    return askConfirm({
      title: 'Tannarxni tekshiring',
      rows: doubtful.slice(0, 5).map((d) => ({ label: d.name, value: `${formatSum(d.cost)} so‘m` })),
      text: [...new Set(doubtful.flatMap((d) => d.warnings.map((w) => w.message)))].slice(0, 4).map((m) => `${m}.`).join(' '),
      confirmLabel: 'Shu narx to‘g‘ri',
      cancelLabel: 'Tuzataman',
    });
  };
}
