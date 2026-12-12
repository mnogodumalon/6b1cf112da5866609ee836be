/**
 * EntityCrud — pre-generated CRUD + overlay plumbing for the dashboard.
 * Compose it; NEVER re-roll dialog state, submit handlers, an overlay stack
 * or a RecordOverlayHost in the page — this file owns all of it.
 *
 * API at a glance:
 *   const data = useDashboardData();
 *   const crud = useEntityCrud(data, {
 *     // optional — the ONE semantic slot on the overlay: the record's next
 *     // workflow step. Return undefined for types without one.
 *     footer: (top) => top.type === 'veranstaltungen'
 *       ? { label: …, onClick: () => … }
 *       : undefined,
 *   });
 *
 *   `top.type` is the SAME camelCase key as `crud.<entity>` — one spelling
 *   per entity, everywhere in this API.
 *   …
 *   crud.veranstaltungen.openCreate({ …defaults })   // create dialog, prefilled — defaults are
 *                                       // shape-tolerant: bare lookup keys / record ids are fine
 *   crud.veranstaltungen.openEdit(record)            // edit dialog (recordId + defaults wired)
 *   crud.veranstaltungen.openDetail(record)          // record overlay — pass the RAW record,
 *                                       // enrichment is resolved inside
 *   crud.overlay                         // RecordOverlayStack<OverlayItem> for drills:
 *                                       // push / pop / replace / close
 *   crud.enriched.veranstaltungen              // the display-ready array for EVERY entity —
 *                                       // Enriched* where relations exist, the raw array
 *                                       // otherwise. Reuse these; never call enrich*()
 *                                       // in the page, and never guess which entity has
 *                                       // one: they all do.
 *   {crud.surfaces}                      // render ONCE at the end of the page JSX:
 *                                       // all entity dialogs + the overlay host
 *
 * Built in (do NOT re-implement): optimistic update + Rückgängig counter-write
 * on edit, fetchAll-on-error, edit-from-overlay, and per-entity overlay bodies
 * (RecordHeader + <{Entity}Details> with every relation reachable and the
 * contextual "+" prefilled; list-field back-references additionally get a
 * "choose existing" picker that links an EXISTING record — built in, do not
 * re-roll). Drag writes (onEventDrop/onCardMove) stay YOURS:
 * optimistic setter first, PATCH in background, undoToast with counter-write.
 *
 * Overlay content per entity (the host renders these — you never compose
 * Details blocks yourself):
 *   veranstaltungen: typ, nummer, name, datum, thema, ort, weitere_informationen  ·  ← interaktionen (list + contextual +)
 *   interaktionen: veranstaltung, titel, prompt_am_anfang, prompt_am_ende  ·  → veranstaltungen · ← rueckmeldungen (list + contextual +) · ← zusammenfassungen (list + contextual +)
 *   rueckmeldungen: interaktion, zeitstempel, antwort, anmerkung, bewertung_prio, kuerzel, email  ·  → interaktionen
 *   zusammenfassungen: zeitstempel, interaktion, zusammenfassung, ergebnis  ·  → interaktionen
 */
import { useState, useMemo, type ReactNode } from 'react';
import type { Veranstaltungen, Interaktionen, Rueckmeldungen, Zusammenfassungen } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { LivingAppsService, createRecordUrl } from '@/services/livingAppsService';
import { enrichInteraktionen, enrichRueckmeldungen, enrichZusammenfassungen } from '@/lib/enrich';
import type { EnrichedInteraktionen, EnrichedRueckmeldungen, EnrichedZusammenfassungen } from '@/types/enriched';
import { useDashboardData } from '@/hooks/useDashboardData';
import {
  useRecordOverlayStack, RecordOverlayHost, RecordHeader,
  type RecordOverlayStack,
} from '@/components/widgets/RecordView';
import { VeranstaltungenDialog, type VeranstaltungenDialogDefaults } from '@/components/dialogs/VeranstaltungenDialog';
import { VeranstaltungenDetails } from '@/components/details/VeranstaltungenDetails';
import { InteraktionenDialog, type InteraktionenDialogDefaults } from '@/components/dialogs/InteraktionenDialog';
import { InteraktionenDetails } from '@/components/details/InteraktionenDetails';
import { RueckmeldungenDialog, type RueckmeldungenDialogDefaults } from '@/components/dialogs/RueckmeldungenDialog';
import { RueckmeldungenDetails } from '@/components/details/RueckmeldungenDetails';
import { ZusammenfassungenDialog, type ZusammenfassungenDialogDefaults } from '@/components/dialogs/ZusammenfassungenDialog';
import { ZusammenfassungenDetails } from '@/components/details/ZusammenfassungenDetails';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { t, appLabel } from '@/i18n';
import { undoToast } from '@/lib/polish';
import { usePermissions } from '@/lib/permissions';
import { toast } from 'sonner';
import { syncDoorsAfterWrite } from '@/lib/publicDoors';
import { displayNameOf, displayPart } from '@/lib/journey/rules';
import { formatDate } from '@/lib/formatters';

// The overlay union — one branch per entity, `record` typed the way the data
// flows: Enriched* where enrichment exists, the raw record type otherwise.
// The host resolves enrichment itself; pages pass raw records everywhere.
export type OverlayItem =
  | { type: 'veranstaltungen'; record: Veranstaltungen }
  | { type: 'interaktionen'; record: EnrichedInteraktionen }
  | { type: 'rueckmeldungen'; record: EnrichedRueckmeldungen }
  | { type: 'zusammenfassungen'; record: EnrichedZusammenfassungen };

/** The useDashboardData() return — pass it in, never re-fetch inside. */
export type EntityCrudData = ReturnType<typeof useDashboardData>;

export interface EntityCrudOptions {
  /** Per-type overlay footer — the record's next workflow step. */
  /** The action may return a sentence — the reason the step was NOT taken; the overlay shows it under the button. */
  footer?: (top: OverlayItem) => ReactNode | { label: ReactNode; onClick: () => void | string | Promise<void | string> } | undefined;
  placement?: 'side' | 'center';
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export interface EntityCrudApi<TRecord, TDefaults> {
  /** Open the create dialog, optionally prefilled (shape-tolerant defaults). */
  openCreate: (defaults?: TDefaults) => void;
  /** Open the edit dialog for a record (recordId + defaults are wired). */
  openEdit: (record: TRecord) => void;
  /** Open the record overlay (raw record is fine — enrichment resolved inside). */
  openDetail: (record: TRecord) => void;
  /** May the signed-in user create/change records of this list? (the
   *  platform's rights — show a „+ Neu“ only when true; openCreate/openEdit
   *  refuse with a notice otherwise). */
  canWrite: boolean;
}

export interface EntityCrud {
  /** The overlay stack for drills: push / pop / replace / close. */
  overlay: RecordOverlayStack<OverlayItem>;
  /** Render ONCE at the end of the page JSX — all dialogs + the overlay host. */
  surfaces: ReactNode;
  veranstaltungen: EntityCrudApi<Veranstaltungen, VeranstaltungenDialogDefaults>;
  interaktionen: EntityCrudApi<Interaktionen, InteraktionenDialogDefaults>;
  rueckmeldungen: EntityCrudApi<Rueckmeldungen, RueckmeldungenDialogDefaults>;
  zusammenfassungen: EntityCrudApi<Zusammenfassungen, ZusammenfassungenDialogDefaults>;
  /** The display-ready array per entity: Enriched* where an enrich function
   *  exists, the raw array otherwise. One key per entity so no page has to
   *  know which is which. Reuse these; never re-enrich in the page. */
  enriched: { veranstaltungen: Veranstaltungen[]; interaktionen: EnrichedInteraktionen[]; rueckmeldungen: EnrichedRueckmeldungen[]; zusammenfassungen: EnrichedZusammenfassungen[] };
}

export function useEntityCrud(data: EntityCrudData, options?: EntityCrudOptions): EntityCrud {
  const overlay = useRecordOverlayStack<OverlayItem>();
  // the platform's rights of the signed-in user (lib/permissions.ts) — unknown = allowed
  const perms = usePermissions();
  const refuse = () => { toast.error(t('perm_denied_title'), { description: t('perm_denied_desc') }); };
  const [veranstaltungenDialog, setVeranstaltungenDialog] = useState<{ defaults?: VeranstaltungenDialogDefaults; editing?: Veranstaltungen } | null>(null);
  const [interaktionenDialog, setInteraktionenDialog] = useState<{ defaults?: InteraktionenDialogDefaults; editing?: Interaktionen } | null>(null);
  const [rueckmeldungenDialog, setRueckmeldungenDialog] = useState<{ defaults?: RueckmeldungenDialogDefaults; editing?: Rueckmeldungen } | null>(null);
  const [zusammenfassungenDialog, setZusammenfassungenDialog] = useState<{ defaults?: ZusammenfassungenDialogDefaults; editing?: Zusammenfassungen } | null>(null);
  const enrichedInteraktionen = useMemo(() => enrichInteraktionen(data.interaktionen, { veranstaltungenMap: data.veranstaltungenMap }), [data.interaktionen, data.veranstaltungenMap]);
  const enrichedRueckmeldungen = useMemo(() => enrichRueckmeldungen(data.rueckmeldungen, { interaktionenMap: data.interaktionenMap }), [data.rueckmeldungen, data.interaktionenMap]);
  const enrichedZusammenfassungen = useMemo(() => enrichZusammenfassungen(data.zusammenfassungen, { interaktionenMap: data.interaktionenMap }), [data.zusammenfassungen, data.interaktionenMap]);

  function detailVeranstaltungen(record: Veranstaltungen, push = false) {
    const item: OverlayItem = { type: 'veranstaltungen', record };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitVeranstaltungen(fields: Veranstaltungen['fields']) {
    const editing = veranstaltungenDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setVeranstaltungen(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateVeranstaltungenEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('veranstaltungen')} — ${t('crud_updated')}`, async () => {
        data.setVeranstaltungen(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateVeranstaltungenEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('veranstaltungen', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createVeranstaltungenEntry(fields);
      undoToast(`${appLabel('veranstaltungen')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('veranstaltungen', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  function detailInteraktionen(record: Interaktionen, push = false) {
    const rec = enrichedInteraktionen.find(r => r.record_id === record.record_id);
    if (!rec) return;
    const item: OverlayItem = { type: 'interaktionen', record: rec };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitInteraktionen(fields: Interaktionen['fields']) {
    const editing = interaktionenDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setInteraktionen(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateInteraktionenEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('interaktionen')} — ${t('crud_updated')}`, async () => {
        data.setInteraktionen(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateInteraktionenEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('interaktionen', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createInteraktionenEntry(fields);
      undoToast(`${appLabel('interaktionen')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('interaktionen', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  function detailRueckmeldungen(record: Rueckmeldungen, push = false) {
    const rec = enrichedRueckmeldungen.find(r => r.record_id === record.record_id);
    if (!rec) return;
    const item: OverlayItem = { type: 'rueckmeldungen', record: rec };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitRueckmeldungen(fields: Rueckmeldungen['fields']) {
    const editing = rueckmeldungenDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setRueckmeldungen(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateRueckmeldungenEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('rueckmeldungen')} — ${t('crud_updated')}`, async () => {
        data.setRueckmeldungen(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateRueckmeldungenEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('rueckmeldungen', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createRueckmeldungenEntry(fields);
      undoToast(`${appLabel('rueckmeldungen')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('rueckmeldungen', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  function detailZusammenfassungen(record: Zusammenfassungen, push = false) {
    const rec = enrichedZusammenfassungen.find(r => r.record_id === record.record_id);
    if (!rec) return;
    const item: OverlayItem = { type: 'zusammenfassungen', record: rec };
    if (push) overlay.push(item); else overlay.replace(item);
  }

  async function submitZusammenfassungen(fields: Zusammenfassungen['fields']) {
    const editing = zusammenfassungenDialog?.editing;
    if (editing) {
      const prev = editing;
      data.setZusammenfassungen(list => list.map(r => (r.record_id === editing.record_id ? { ...r, fields } : r)));
      try {
        await LivingAppsService.updateZusammenfassungenEntry(editing.record_id, fields);
      } catch (err) {
        data.fetchAll();
        throw err;
      }
      undoToast(`${appLabel('zusammenfassungen')} — ${t('crud_updated')}`, async () => {
        data.setZusammenfassungen(list => list.map(r => (r.record_id === prev.record_id ? prev : r)));
        try { await LivingAppsService.updateZusammenfassungenEntry(prev.record_id, prev.fields); } catch { data.fetchAll(); }
      });
      void syncDoorsAfterWrite('zusammenfassungen', editing.record_id, fields as Record<string, unknown>);
    } else {
      const made = await LivingAppsService.createZusammenfassungenEntry(fields);
      undoToast(`${appLabel('zusammenfassungen')} — ${t('crud_created')}`);
      // EF-51: a new parent record gets its pair of doors right away (the record's own link)
      const madeId = (made as { id?: string; record_id?: string } | undefined)?.id ?? (made as { record_id?: string } | undefined)?.record_id;
      if (madeId) void syncDoorsAfterWrite('zusammenfassungen', madeId, fields as Record<string, unknown>).then(r => { if (!r.ok) toast.error(r.message ? `${t('door_failed')}: ${r.message}` : t('door_failed_later')); });
      data.fetchAll();
    }
  }

  const surfaces = (
    <>
      <VeranstaltungenDialog
        open={veranstaltungenDialog !== null}
        onClose={() => setVeranstaltungenDialog(null)}
        onSubmit={submitVeranstaltungen}
        defaultValues={veranstaltungenDialog?.defaults}
        recordId={veranstaltungenDialog?.editing?.record_id}
        enablePhotoScan={AI_PHOTO_SCAN['Veranstaltungen']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Veranstaltungen']}
      />
      <InteraktionenDialog
        open={interaktionenDialog !== null}
        onClose={() => setInteraktionenDialog(null)}
        onSubmit={submitInteraktionen}
        defaultValues={interaktionenDialog?.defaults}
        recordId={interaktionenDialog?.editing?.record_id}
        veranstaltungenList={data.veranstaltungen}
        enablePhotoScan={AI_PHOTO_SCAN['Interaktionen']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Interaktionen']}
      />
      <RueckmeldungenDialog
        open={rueckmeldungenDialog !== null}
        onClose={() => setRueckmeldungenDialog(null)}
        onSubmit={submitRueckmeldungen}
        defaultValues={rueckmeldungenDialog?.defaults}
        recordId={rueckmeldungenDialog?.editing?.record_id}
        interaktionenList={data.interaktionen}
        enablePhotoScan={AI_PHOTO_SCAN['Rueckmeldungen']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Rueckmeldungen']}
      />
      <ZusammenfassungenDialog
        open={zusammenfassungenDialog !== null}
        onClose={() => setZusammenfassungenDialog(null)}
        onSubmit={submitZusammenfassungen}
        defaultValues={zusammenfassungenDialog?.defaults}
        recordId={zusammenfassungenDialog?.editing?.record_id}
        interaktionenList={data.interaktionen}
        enablePhotoScan={AI_PHOTO_SCAN['Zusammenfassungen']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Zusammenfassungen']}
      />
      <RecordOverlayHost
        overlay={overlay}
        placement={options?.placement}
        size={options?.size}
        footer={options?.footer}
        render={(top) => {
          if (top.type === 'veranstaltungen') {
            return (
              <>
                <RecordHeader title={displayNameOf('veranstaltungen', top.record.fields as Record<string, unknown>) || appLabel('veranstaltungen')} subtitle={top.record.fields.datum ? formatDate(top.record.fields.datum) : undefined} />
                <VeranstaltungenDetails
                  record={top.record}
                  interaktionenList={data.interaktionen}
                  onOpenInteraktionen={(r) => detailInteraktionen(r, true)}
                  onAddInteraktionen={perms.canWrite('interaktionen') ? () => setInteraktionenDialog({ defaults: { veranstaltung: createRecordUrl(APP_IDS.VERANSTALTUNGEN, top.record.record_id) } }) : undefined}
                />
              </>
            );
          }
          if (top.type === 'interaktionen') {
            return (
              <>
                <RecordHeader title={displayNameOf('interaktionen', top.record.fields as Record<string, unknown>) || appLabel('interaktionen')} subtitle={undefined} />
                <InteraktionenDetails
                  record={top.record}
                  veranstaltungenList={data.veranstaltungen}
                  onOpenVeranstaltungen={(r) => detailVeranstaltungen(r, true)}
                  rueckmeldungenList={data.rueckmeldungen}
                  onOpenRueckmeldungen={(r) => detailRueckmeldungen(r, true)}
                  onAddRueckmeldungen={perms.canWrite('rueckmeldungen') ? () => setRueckmeldungenDialog({ defaults: { interaktion: createRecordUrl(APP_IDS.INTERAKTIONEN, top.record.record_id) } }) : undefined}
                  zusammenfassungenList={data.zusammenfassungen}
                  onOpenZusammenfassungen={(r) => detailZusammenfassungen(r, true)}
                  onAddZusammenfassungen={perms.canWrite('zusammenfassungen') ? () => setZusammenfassungenDialog({ defaults: { interaktion: createRecordUrl(APP_IDS.INTERAKTIONEN, top.record.record_id) } }) : undefined}
                />
              </>
            );
          }
          if (top.type === 'rueckmeldungen') {
            return (
              <>
                <RecordHeader title={displayNameOf('rueckmeldungen', top.record.fields as Record<string, unknown>) || appLabel('rueckmeldungen')} subtitle={top.record.fields.zeitstempel ? formatDate(top.record.fields.zeitstempel) : undefined} />
                <RueckmeldungenDetails
                  record={top.record}
                  interaktionenList={data.interaktionen}
                  onOpenInteraktionen={(r) => detailInteraktionen(r, true)}
                />
              </>
            );
          }
          if (top.type === 'zusammenfassungen') {
            return (
              <>
                <RecordHeader title={displayNameOf('zusammenfassungen', top.record.fields as Record<string, unknown>) || appLabel('zusammenfassungen')} subtitle={top.record.fields.zeitstempel ? formatDate(top.record.fields.zeitstempel) : undefined} />
                <ZusammenfassungenDetails
                  record={top.record}
                  interaktionenList={data.interaktionen}
                  onOpenInteraktionen={(r) => detailInteraktionen(r, true)}
                />
              </>
            );
          }
          return null;
        }}
        canEdit={(top) => {
          if (top.type === 'veranstaltungen') return perms.canWrite('veranstaltungen');
          if (top.type === 'interaktionen') return perms.canWrite('interaktionen');
          if (top.type === 'rueckmeldungen') return perms.canWrite('rueckmeldungen');
          if (top.type === 'zusammenfassungen') return perms.canWrite('zusammenfassungen');
          return true;
        }}
        onEdit={(top) => {
          overlay.close();
          if (top.type === 'veranstaltungen') setVeranstaltungenDialog({ editing: top.record, defaults: top.record.fields });
          if (top.type === 'interaktionen') setInteraktionenDialog({ editing: top.record, defaults: top.record.fields });
          if (top.type === 'rueckmeldungen') setRueckmeldungenDialog({ editing: top.record, defaults: top.record.fields });
          if (top.type === 'zusammenfassungen') setZusammenfassungenDialog({ editing: top.record, defaults: top.record.fields });
        }}
      />
    </>
  );

  return {
    overlay,
    surfaces,
    veranstaltungen: {
      openCreate: (defaults?: VeranstaltungenDialogDefaults) => (perms.canWrite('veranstaltungen') ? setVeranstaltungenDialog({ defaults }) : refuse()),
      openEdit: (record: Veranstaltungen) => (perms.canWrite('veranstaltungen') ? setVeranstaltungenDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Veranstaltungen) => detailVeranstaltungen(record, false),
      canWrite: perms.canWrite('veranstaltungen'),
    },
    interaktionen: {
      openCreate: (defaults?: InteraktionenDialogDefaults) => (perms.canWrite('interaktionen') ? setInteraktionenDialog({ defaults }) : refuse()),
      openEdit: (record: Interaktionen) => (perms.canWrite('interaktionen') ? setInteraktionenDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Interaktionen) => detailInteraktionen(record, false),
      canWrite: perms.canWrite('interaktionen'),
    },
    rueckmeldungen: {
      openCreate: (defaults?: RueckmeldungenDialogDefaults) => (perms.canWrite('rueckmeldungen') ? setRueckmeldungenDialog({ defaults }) : refuse()),
      openEdit: (record: Rueckmeldungen) => (perms.canWrite('rueckmeldungen') ? setRueckmeldungenDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Rueckmeldungen) => detailRueckmeldungen(record, false),
      canWrite: perms.canWrite('rueckmeldungen'),
    },
    zusammenfassungen: {
      openCreate: (defaults?: ZusammenfassungenDialogDefaults) => (perms.canWrite('zusammenfassungen') ? setZusammenfassungenDialog({ defaults }) : refuse()),
      openEdit: (record: Zusammenfassungen) => (perms.canWrite('zusammenfassungen') ? setZusammenfassungenDialog({ editing: record, defaults: record.fields }) : refuse()),
      openDetail: (record: Zusammenfassungen) => detailZusammenfassungen(record, false),
      canWrite: perms.canWrite('zusammenfassungen'),
    },
    enriched: { veranstaltungen: data.veranstaltungen, interaktionen: enrichedInteraktionen, rueckmeldungen: enrichedRueckmeldungen, zusammenfassungen: enrichedZusammenfassungen },
  };
}
