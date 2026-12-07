import {
  DebtDocument,
  DebtRepaymentReceipt,
  NasiyaRecord,
  PosShiftSession,
  PosTransaction,
  ZReportRecord,
} from '../types';

export interface ApiSyncState {
  status: 'idle' | 'syncing' | 'synced' | 'error';
  lastSyncedAt: string | null;
  pendingCount: number;
  lastError: string | null;
}

export interface NasiyaPosStoreState {
  nasiyaRecords: NasiyaRecord[];
  repaymentReceipts: DebtRepaymentReceipt[];
  posTransactions: PosTransaction[];
  posShiftOpen: Record<string, boolean>;
  posShifts: Record<string, PosShiftSession>;
  zReports: ZReportRecord[];
  sync: ApiSyncState;
}

export type NasiyaPosAction =
  | { type: 'SYNC_START' }
  | { type: 'SYNC_SUCCESS'; timestamp: string }
  | { type: 'SYNC_ERROR'; error: string }
  | { type: 'HYDRATE_NASIYA_POS'; payload: Partial<NasiyaPosStoreState> }
  | { type: 'SET_NASIYA_RECORDS'; payload: NasiyaRecord[] }
  | { type: 'ADD_REPAYMENT_RECEIPT'; payload: DebtRepaymentReceipt }
  | { type: 'SET_POS_TRANSACTIONS'; payload: PosTransaction[] }
  | { type: 'SET_POS_SHIFT_OPEN'; payload: Record<string, boolean> }
  | { type: 'SET_POS_SHIFTS'; payload: Record<string, PosShiftSession> }
  | { type: 'ADD_Z_REPORT'; payload: ZReportRecord };

export function nasiyaPosReducer(
  state: NasiyaPosStoreState,
  action: NasiyaPosAction
): NasiyaPosStoreState {
  switch (action.type) {
    case 'SYNC_START':
      return {
        ...state,
        sync: {
          ...state.sync,
          status: 'syncing',
          pendingCount: state.sync.pendingCount + 1,
          lastError: null,
        },
      };
    case 'SYNC_SUCCESS':
      return {
        ...state,
        sync: {
          ...state.sync,
          status: 'synced',
          lastSyncedAt: action.timestamp,
          pendingCount: Math.max(0, state.sync.pendingCount - 1),
          lastError: null,
        },
      };
    case 'SYNC_ERROR':
      return {
        ...state,
        sync: {
          ...state.sync,
          status: 'error',
          pendingCount: Math.max(0, state.sync.pendingCount - 1),
          lastError: action.error,
        },
      };
    case 'HYDRATE_NASIYA_POS':
      return {
        ...state,
        ...action.payload,
      };
    case 'SET_NASIYA_RECORDS':
      return { ...state, nasiyaRecords: action.payload };
    case 'ADD_REPAYMENT_RECEIPT':
      return {
        ...state,
        repaymentReceipts: [action.payload, ...state.repaymentReceipts],
      };
    case 'SET_POS_TRANSACTIONS':
      return { ...state, posTransactions: action.payload };
    case 'SET_POS_SHIFT_OPEN':
      return { ...state, posShiftOpen: action.payload };
    case 'SET_POS_SHIFTS':
      return { ...state, posShifts: action.payload };
    case 'ADD_Z_REPORT':
      return { ...state, zReports: [action.payload, ...state.zReports] };
    default:
      return state;
  }
}

export function getDebtorDocuments(rec: NasiyaRecord): DebtDocument[] {
  if (rec.documents && rec.documents.length > 0) {
    return rec.documents;
  }
  return [];
}

export interface FifoAllocationPreview {
  docId: string;
  docNumber: string;
  title: string;
  status: DebtDocument['status'];
  remainingBefore: number;
  appliedAmount: number;
  remainingAfter: number;
}

export function calculateFifoAllocation(
  docs: DebtDocument[],
  amount: number,
  mode: 'fifo' | 'manual' = 'fifo',
  selectedDocIds: string[] = []
): {
  allocations: FifoAllocationPreview[];
  totalApplied: number;
  overdueClosedAmount: number;
  currentClosedAmount: number;
} {
  let pool = Math.max(0, amount);
  const unpaid = docs.filter((d) => d.totalAmount - d.paidAmount > 0);
  const priorityOrder: Record<DebtDocument['status'], number> = {
    overdue: 0,
    due_today: 1,
    active: 2,
    closed: 3,
  };

  const candidates =
    mode === 'manual' && selectedDocIds.length > 0
      ? unpaid.filter((d) => selectedDocIds.includes(d.id))
      : [...unpaid].sort((a, b) => priorityOrder[a.status] - priorityOrder[b.status]);

  let overdueClosedAmount = 0;
  let currentClosedAmount = 0;

  const allocations: FifoAllocationPreview[] = candidates.map((doc) => {
    const remainingBefore = Math.max(0, doc.totalAmount - doc.paidAmount);
    const applied = Math.min(remainingBefore, pool);
    pool -= applied;
    if (doc.status === 'overdue') {
      overdueClosedAmount += applied;
    } else {
      currentClosedAmount += applied;
    }
    return {
      docId: doc.id,
      docNumber: doc.docNumber,
      title: doc.title,
      status: doc.status,
      remainingBefore,
      appliedAmount: applied,
      remainingAfter: Math.max(0, remainingBefore - applied),
    };
  });

  const totalApplied = overdueClosedAmount + currentClosedAmount;
  return { allocations, totalApplied, overdueClosedAmount, currentClosedAmount };
}

export interface ShiftReconciliationSummary {
  openingFloat: number;
  cashSalesTotal: number;
  cardSalesTotal: number;
  onlineSalesTotal: number;
  nasiyaSalesTotal: number;
  nasiyaCashRepaymentTotal: number;
  cashInTotal: number;
  encashmentTotal: number;
  refundCashOutTotal: number;
  expectedCashInDrawer: number;
  totalTurnover: number;
  receiptCount: number;
  refundCount: number;
}

export function computeShiftReconciliation(
  shift: PosShiftSession,
  transactions: PosTransaction[]
): ShiftReconciliationSummary {
  let cashSalesTotal = 0;
  let cardSalesTotal = 0;
  let onlineSalesTotal = 0;
  let nasiyaSalesTotal = 0;
  let refundCount = 0;
  let refundTotalFromTx = 0;

  transactions.forEach((tx) => {
    if (tx.status === 'refunded') {
      refundCount += 1;
      refundTotalFromTx += tx.refundedAmount ?? tx.totalAmount;
      return;
    }
    if (tx.status === 'partial_refund' && tx.refundedAmount) {
      refundCount += 1;
      refundTotalFromTx += tx.refundedAmount;
    }
    const net = Math.max(0, tx.totalAmount - (tx.refundedAmount ?? 0));
    if (tx.paymentMethod === 'Naqd') cashSalesTotal += net;
    else if (tx.paymentMethod === 'Uzcard / Humo') cardSalesTotal += net;
    else if (tx.paymentMethod === 'Click / Payme') onlineSalesTotal += net;
    else if (tx.paymentMethod === 'Nasiya') {
      nasiyaSalesTotal += net;
      if (tx.initialPaidAmount) cashSalesTotal += tx.initialPaidAmount;
    }
  });

  let cashInTotal = 0;
  let encashmentTotal = 0;
  let nasiyaCashRepaymentTotal = 0;
  let refundMovementsOut = 0;

  shift.movements.forEach((m) => {
    if (m.type === 'cash_in') cashInTotal += m.amount;
    else if (m.type === 'encashment') encashmentTotal += m.amount;
    else if (m.type === 'nasiya_cash_in') nasiyaCashRepaymentTotal += m.amount;
    else if (m.type === 'refund_out') refundMovementsOut += m.amount;
  });

  const refundCashOutTotal = Math.max(refundMovementsOut, refundTotalFromTx);

  const expectedCashInDrawer = Math.max(
    0,
    shift.openingFloat +
      cashSalesTotal +
      nasiyaCashRepaymentTotal +
      cashInTotal -
      encashmentTotal -
      refundMovementsOut
  );

  const totalTurnover = cashSalesTotal + cardSalesTotal + onlineSalesTotal + nasiyaSalesTotal;

  return {
    openingFloat: shift.openingFloat,
    cashSalesTotal,
    cardSalesTotal,
    onlineSalesTotal,
    nasiyaSalesTotal,
    nasiyaCashRepaymentTotal,
    cashInTotal,
    encashmentTotal,
    refundCashOutTotal,
    expectedCashInDrawer,
    totalTurnover,
    receiptCount: transactions.length,
    refundCount,
  };
}
