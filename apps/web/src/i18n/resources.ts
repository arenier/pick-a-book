import shellEn from '../app/i18n/en.json';
import shellFr from '../app/i18n/fr.json';
import accessEn from '../features/access/i18n/en.json';
import accessFr from '../features/access/i18n/fr.json';
import photoUploadEn from '../features/photo-upload/i18n/en.json';
import photoUploadFr from '../features/photo-upload/i18n/fr.json';
import reconciliationEn from '../features/reconciliation/i18n/en.json';
import reconciliationFr from '../features/reconciliation/i18n/fr.json';
import uploadHistoryEn from '../features/upload-history/i18n/en.json';
import uploadHistoryFr from '../features/upload-history/i18n/fr.json';

/**
 * Every catalog of the front, one namespace per slice plus the shell's (ADR 0011). This is the
 * only module that knows them all — the composition root of the front, as `main.tsx` is; a slice
 * reads its own namespace through `useTranslation`, never another slice's catalog.
 *
 * French is the source language: its catalogs give the keys their types (`i18next.d.ts`). The
 * mechanics — detection, fallback, React — live behind the facade of `@pick-a-book/shared-i18n`.
 */
export const resources = {
  fr: {
    shell: shellFr,
    access: accessFr,
    'photo-upload': photoUploadFr,
    'upload-history': uploadHistoryFr,
    reconciliation: reconciliationFr,
  },
  en: {
    shell: shellEn,
    access: accessEn,
    'photo-upload': photoUploadEn,
    'upload-history': uploadHistoryEn,
    reconciliation: reconciliationEn,
  },
};
