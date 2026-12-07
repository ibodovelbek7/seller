import React, { useRef, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { Language, SmsCategory } from '../types';

const DYNAMIC_VARIABLES = [
  '{mijoz_ismi}',
  '{qarz_summasi}',
  '{tolov_muddati}',
  '{dokon_nomi}',
  '{dokon_telefoni}',
  '{buyurtma_id}',
  '{havola}',
];

export const SmsTemplatesScreen: React.FC = () => {
  const {
    smsTemplates,
    smsBillingSettings,
    selectedStoreId,
    stores,
    updateSmsTemplate,
    addSmsTemplate,
    sendSmsMessage,
  } = useApp();

  const [lang, setLang] = useState<Language>('uz');
  const [catFilter, setCatFilter] = useState<'all' | SmsCategory>('all');
  const [expandedId, setExpandedId] = useState<string>(smsTemplates[0]?.id || '');
  const [draftBodies, setDraftBodies] = useState<Record<string, string>>({});
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<SmsCategory>('order');
  const [newTrigger, setNewTrigger] = useState('Buyurtma tayyor bo‘lganda');
  const [newRecipient, setNewRecipient] = useState('Mijoz');
  const [newBody, setNewBody] = useState(
    'Hurmatli {mijoz_ismi}! {dokon_nomi} buyurtmangiz #{buyurtma_id} tayyor.'
  );

  const textareaRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const activeStore = stores.find((s) => s.id === selectedStoreId) || stores[0];

  const filtered = smsTemplates.filter(
    (t) => t.language === lang && (catFilter === 'all' || t.category === catFilter)
  );

  const insertVariable = (templateId: string, currentText: string, token: string) => {
    const el = textareaRefs.current[templateId];
    if (!el) {
      setDraftBodies((prev) => ({ ...prev, [templateId]: `${currentText} ${token}`.trim() }));
      return;
    }
    const start = el.selectionStart ?? currentText.length;
    const end = el.selectionEnd ?? currentText.length;
    const updated = currentText.slice(0, start) + token + currentText.slice(end);
    setDraftBodies((prev) => ({ ...prev, [templateId]: updated }));
  };

  const analyzeBody = (text: string) => {
    const isUnicode = /[^\u0000-\u007F]/.test(text.replace(/[‘’`]/g, "'"));
    const perSeg = isUnicode ? 70 : 160;
    const segments = Math.max(1, Math.ceil(Math.max(1, text.length) / perSeg));
    const cost = segments * smsBillingSettings.ratePerSegment;
    return { isUnicode, perSeg, segments, cost };
  };

  const handleCreateTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newBody.trim()) return;
    const created = addSmsTemplate({
      title: newTitle.trim(),
      category: newCategory,
      triggerLabel: newTrigger.trim(),
      recipientLabel: newRecipient.trim(),
      language: lang,
      isActive: true,
      body: newBody.trim(),
    });
    setExpandedId(created.id);
    setNewModalOpen(false);
    setNewTitle('');
  };

  return (
    <AppShell
      mode="stack"
      title="SMS Shablonlari"
      rightAction={
        <button
          type="button"
          onClick={() => setNewModalOpen(true)}
          className="px-3 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold flex items-center gap-1 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[17px]">add</span>
          <span>Yangi shablon</span>
        </button>
      }
    >
      <div className="space-y-4 max-w-4xl mx-auto">
        {/* Language & Category Filter Bar */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'all', label: 'Barchasi' },
                { id: 'debt', label: 'Qarzdorlik' },
                { id: 'order', label: 'Buyurtmalar' },
                { id: 'staff', label: 'Xodimlar' },
                { id: 'cashier', label: 'Kassa' },
              ] as { id: 'all' | SmsCategory; label: string }[]
            ).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCatFilter(c.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer ${
                  catFilter === c.id
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-surface-container-low dark:bg-slate-800 p-1 rounded-xl self-start sm:self-auto">
            {(['uz', 'ru', 'en'] as Language[]).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                className={`px-3 py-1 rounded-lg text-xs font-bold uppercase cursor-pointer ${
                  lang === l
                    ? 'bg-surface-container-lowest dark:bg-slate-900 text-primary shadow-xs'
                    : 'text-outline'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </section>

        {/* Template List */}
        <section className="space-y-3">
          {filtered.map((tmpl) => {
            const isOpen = expandedId === tmpl.id;
            const currentBody = draftBodies[tmpl.id] ?? tmpl.body;
            const metrics = analyzeBody(currentBody);

            return (
              <div
                key={tmpl.id}
                className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl border border-surface-container dark:border-slate-800 shadow-xs overflow-hidden"
              >
                <div className="p-4 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? '' : tmpl.id)}
                    className="flex-1 text-left min-w-0 cursor-pointer"
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-mono font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-md">
                        {tmpl.code}
                      </span>
                      <span className="text-sm font-bold text-on-surface dark:text-white truncate">
                        {tmpl.title}
                      </span>
                    </div>
                    <p className="text-xs text-outline dark:text-slate-400 mt-1">
                      Trigger: {tmpl.triggerLabel} · Qabul qiluvchi: {tmpl.recipientLabel}
                    </p>
                  </button>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={tmpl.isActive}
                        onChange={() =>
                          updateSmsTemplate(tmpl.id, { isActive: !tmpl.isActive })
                        }
                        className="sr-only"
                      />
                      <span
                        className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                          tmpl.isActive ? 'bg-primary' : 'bg-outline-variant dark:bg-slate-700'
                        }`}
                      >
                        <span
                          className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                            tmpl.isActive ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setExpandedId(isOpen ? '' : tmpl.id)}
                      className="w-8 h-8 rounded-full hover:bg-surface-container-low dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[20px] text-outline">
                        {isOpen ? 'expand_less' : 'expand_more'}
                      </span>
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="px-4 pb-4 pt-2 border-t border-surface-container dark:border-slate-800 space-y-3">
                    <div>
                      <div className="text-[11px] font-semibold text-outline mb-1.5">
                        Dinamik o‘zgaruvchilarni qo‘shish:
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {DYNAMIC_VARIABLES.map((token) => (
                          <button
                            key={token}
                            type="button"
                            onClick={() => insertVariable(tmpl.id, currentBody, token)}
                            className="px-2.5 py-1 rounded-lg bg-secondary-container/70 hover:bg-secondary-container text-on-secondary-container text-[11px] font-mono font-bold cursor-pointer"
                          >
                            +{token}
                          </button>
                        ))}
                      </div>
                    </div>

                    <textarea
                      ref={(el) => {
                        textareaRefs.current[tmpl.id] = el;
                      }}
                      rows={4}
                      value={currentBody}
                      onChange={(e) =>
                        setDraftBodies((prev) => ({ ...prev, [tmpl.id]: e.target.value }))
                      }
                      className="w-full p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                    />

                    {/* Live GSM/Unicode & Cost Meter */}
                    <div className="rounded-xl bg-surface-container-low/80 dark:bg-slate-800/80 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-on-surface dark:text-white tabular-nums">
                          {currentBody.length} belgi
                        </span>
                        <span className="text-outline">·</span>
                        <span className="font-semibold text-primary">
                          {metrics.segments} segment ({metrics.isUnicode ? 'Unicode 70' : 'GSM 160'})
                        </span>
                      </div>
                      <span className="font-bold text-on-surface dark:text-white tabular-nums">
                        Taxminiy narx: {metrics.cost} so‘m
                      </span>
                    </div>

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const previewBody = currentBody
                            .replace('{mijoz_ismi}', 'Ali Valiyev')
                            .replace('{dokon_nomi}', activeStore.name)
                            .replace('{qarz_summasi}', '250 000')
                            .replace('{tolov_muddati}', '05.03.2025')
                            .replace('{dokon_telefoni}', activeStore.phone)
                            .replace('{buyurtma_id}', 'OK-8945')
                            .replace('{havola}', 'olibkel.uz/o/8945');
                          sendSmsMessage({
                            storeId: activeStore.id,
                            channel: 'sms',
                            recipientName: 'Test Mijoz',
                            recipientRole: 'customer',
                            recipientPhone: '+998 90 123 45 67',
                            purposeTitle: `Sinov: ${tmpl.title}`,
                            category: tmpl.category,
                            body: previewBody,
                            templateName: tmpl.title,
                          });
                        }}
                        className="px-4 py-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-bold text-on-surface dark:text-white cursor-pointer"
                      >
                        Sinov SMS yuborish
                      </button>
                      <button
                        type="button"
                        onClick={() => updateSmsTemplate(tmpl.id, { body: currentBody })}
                        className="px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs font-bold cursor-pointer"
                      >
                        Saqlash
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {filtered.length === 0 && (
            <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-8 text-center text-sm text-outline">
              Tanlangan til ({lang.toUpperCase()}) va kategoriya bo‘yicha shablonlar hali yo‘q.
              Yangi shablon tugmasi orqali qo‘shishingiz mumkin.
            </div>
          )}
        </section>

        <div className="rounded-xl bg-secondary-container/40 dark:bg-emerald-950/30 border border-primary/20 p-4 text-xs text-on-surface-variant dark:text-slate-300 flex items-start gap-2.5">
          <span className="material-symbols-outlined text-primary text-[19px] shrink-0">
            security
          </span>
          <span>
            Xavfsizlik qoidasi: shablonlarda bank karta raqamlari yoki maxfiy parollarni uzatish
            taqiqlanadi. Barcha matnlar Eskiz.uz moderatsiyasidan o‘tgan.
          </span>
        </div>
      </div>

      {/* Create Template Modal */}
      {newModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setNewModalOpen(false)}
        >
          <form
            onSubmit={handleCreateTemplate}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-on-surface dark:text-white">
                Yangi SMS Shablon Yaratish ({lang.toUpperCase()})
              </h3>
              <button
                type="button"
                onClick={() => setNewModalOpen(false)}
                className="w-8 h-8 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div>
              <label className="text-xs font-semibold text-outline block mb-1">Shablon nomi</label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Masalan: Buyurtma olib ketishga tayyor"
                className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-outline block mb-1">Kategoriya</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as SmsCategory)}
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-white"
                >
                  <option value="order">Buyurtmalar</option>
                  <option value="debt">Qarzdorlik</option>
                  <option value="staff">Xodimlar</option>
                  <option value="cashier">Kassa</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-outline block mb-1">Qabul qiluvchi</label>
                <input
                  type="text"
                  value={newRecipient}
                  onChange={(e) => setNewRecipient(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-outline block mb-1">Hodisa (Trigger)</label>
              <input
                type="text"
                value={newTrigger}
                onChange={(e) => setNewTrigger(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-white"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-outline block mb-1">Shablon matni</label>
              <textarea
                rows={3}
                required
                value={newBody}
                onChange={(e) => setNewBody(e.target.value)}
                className="w-full p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-white"
              />
            </div>

            <button
              type="submit"
              className="w-full h-12 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-bold text-sm cursor-pointer"
            >
              Shablonni yaratish
            </button>
          </form>
        </div>
      )}
    </AppShell>
  );
};
