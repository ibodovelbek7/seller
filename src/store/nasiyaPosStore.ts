import {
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
