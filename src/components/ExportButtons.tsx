import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { downloadAuthenticatedFile, getReadableErrorMessage } from '../services/apiClient';

export type ExportFormat = 'csv' | 'xlsx' | 'pdf';

const ICONS: Record<ExportFormat, string> = { csv: 'csv', xlsx: 'table_view', pdf: 'picture_as_pdf' };

/** Faylni server tayyorlaydi: unda ekrandagi sahifa emas, filtrga mos hamma yozuv bo‘ladi. */
export const ExportButtons: React.FC<{
  endpoint: string;
  query?: Record<string, string | number | undefined>;
  /** Kengaytmasiz fayl nomi. */
  filename: string;
  formats?: ExportFormat[];
  disabled?: boolean;
}> = ({ endpoint, query, filename, formats = ['xlsx', 'csv'], disabled }) => {
  const { showToast } = useApp();
  const [busy, setBusy] = useState<ExportFormat | null>(null);

  const download = async (format: ExportFormat) => {
    setBusy(format);
    try {
      await downloadAuthenticatedFile(endpoint, `${filename}.${format}`, { ...query, format });
      showToast('Hisobot yuklab olindi', 'download');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Hisobotni yuklab bo‘lmadi'), 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-wrap gap-2">
      {formats.map((format) => (
        <button
          key={format}
          type="button"
          disabled={disabled || busy !== null}
          onClick={() => void download(format)}
          className="flex-1 min-w-[96px] h-11 px-4 rounded-xl bg-primary/10 text-primary dark:text-emerald-400 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-primary/15 disabled:opacity-40 cursor-pointer disabled:cursor-default"
        >
          <span className={`material-symbols-outlined text-[18px] ${busy === format ? 'animate-spin' : ''}`}>
            {busy === format ? 'progress_activity' : ICONS[format]}
          </span>
          <span>{format === 'xlsx' ? 'Excel' : format.toUpperCase()}</span>
        </button>
      ))}
    </div>
  );
};
