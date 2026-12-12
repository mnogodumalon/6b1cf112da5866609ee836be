/**
 * useVeranstaltungAnlegenFlow — the plumbing of the flow « Veranstaltung anlegen », generated from the plan.
 *
 * Writes `veranstaltungen`: asks `typ`, `datum`, `thema`, `ort`, `weitere_informationen`.
 * The hook OWNS: the form(s) with exactly these fields and the plan's required
 * ingredients, one record search per picked field (columns and filter from
 * the plan), and the submit plan with its fixed and derived values. A page
 * that only calls `flow.submit.run()` cannot write a field the plan does not
 * know — there is no way to spell it.
 *
 * YOU decide what a person notices, through the options:
 *   steps     which wizard step asks which field (default: one step per pick,
 *             then one for the typed fields, then "Prüfen" = step 2)
 *   items     how a search hit is displayed per pick (title, subtitle, status …)
 *   initial   prefills for typed fields
 *   messages  the sentence for an empty required field, per field
 *
 *   const flow = useVeranstaltungAnlegenFlow({
 *     steps: { typ: 1, datum: 1, thema: 1, ort: 1, weitere_informationen: 1 },
 *   });
 *   <IntentWizardShell forms={flow.forms} draftKey={flow.draftKey} …>
 *     <Bound form={flow.forms.veranstaltungen} name="typ" />
 *     <Bound form={flow.forms.veranstaltungen} name="datum" />
 *     <Bound form={flow.forms.veranstaltungen} name="thema" />
 *     <Bound form={flow.forms.veranstaltungen} name="ort" />
 *     <Bound form={flow.forms.veranstaltungen} name="weitere_informationen" />
 *     <StepNav onNext={() => flow.validateStep(n)} />
 *     {!flow.submit.done && <SummaryStep forms={flow.formList} submit={flow.submit} />}
 *     {flow.submit.result && <SuccessStep result={flow.submit.result} forms={flow.formList} submit={flow.submit} />}
 *   </IntentWizardShell>
 */
import { useEffect, useRef, useState } from 'react';
import { readJourneyExtra, writeJourneyExtra } from '@/lib/journey/draft';
import { DOOR_PARENTS, nounOne } from '@/config/plan';
import { syncDoorsAfterWrite } from '@/lib/publicDoors';
import {
  useStepForm, useJourneySubmit, useRecordSearch,
  fieldText, fieldLookup, fieldLookups, fieldNumber, fieldDate, fieldRef,
  todayIso, nowIso, isEmptyValue, policyFixedValue, withPickPolicy, usePolicyVersion,  type StepForm, type JourneyRecord, type RefContext, type SelectItemLike, type FormValues, type PlanStep, type PlanContext,} from '@/lib/journey';
import { servicePort } from '@/services/journeyPort';
import { readOnly } from '@/lib/journey/port';
import { entityLabel } from '@/lib/journey/rules';

export type VeranstaltungAnlegenFieldKey = 'datum' | 'ort' | 'thema' | 'typ' | 'weitere_informationen';

export interface VeranstaltungAnlegenForms {
  veranstaltungen: StepForm<'veranstaltungen'>;
}

// Alias so the option generics stay readable.
type Key = VeranstaltungAnlegenFieldKey;

export interface VeranstaltungAnlegenFlowOptions {
  /** field → wizard step that asks it; drives „Ändern“ links and answer chips. */
  steps?: Partial<Record<Key, number>>;
  initial?: Partial<Record<Key, unknown>>;
  messages?: Partial<Record<Key, string>>;
  /** The plan's checks BEFORE the write (custom-block spec, step 2: they had no way into the send — the page may
   *  not call useJourneySubmit next to its hook): fresh reads, the sentence that refuses, or null. */
  check?: (ctx: PlanContext) => Promise<string | null | undefined> | string | null | undefined;
}

const DEFAULT_STEPS: Record<string, number> = {"datum": 1, "ort": 1, "thema": 1, "typ": 1, "weitere_informationen": 1};
/** The door a page of this flow reads through — one stable object, no write on it. */
const flowReadPort = readOnly(servicePort);

export const VERANSTALTUNGANLEGEN_REVIEW_STEP = 2;

// local calendar day — the ISO-string of a Date is UTC and flips the date in the evening (J-7)
function isoDaysFromToday(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Returns T, not Partial<T>: a Record's index signature is already "maybe
// absent", and Partial<Record<string, string>> does not assign to the
// Record<string, string> useStepForm wants (tsc, live 23.09.2026 — eight
// errors, one per hook, caught only in the sandbox build).
function only<T extends Record<string, unknown>>(obj: T | undefined, keys: string[]): T | undefined {
  if (!obj) return undefined;
  const out: Record<string, unknown> = {};
  for (const k of keys) if (k in obj) out[k] = obj[k];
  return out as T;
}

function hasValues(form: StepForm): boolean {
  return form.keys.some(k => !isEmptyValue(form.values[k]));
}

export function useVeranstaltungAnlegenFlow(options: VeranstaltungAnlegenFlowOptions = {}) {
  const steps = { ...DEFAULT_STEPS, ...(options.steps ?? {}) } as Record<string, number>;
  const veranstaltungen = useStepForm('veranstaltungen', {
    fields: ["typ", "datum", "thema", "ort", "weitere_informationen"],
    steps: only(steps, ["typ", "datum", "thema", "ort", "weitere_informationen"]) as Record<string, number>,
    // the plan builds a value from these — required here, whatever the app's base view says
    required: { typ: true },
    initial: only(options.initial as FormValues | undefined, ["typ", "datum", "thema", "ort", "weitere_informationen"]),
    messages: only(options.messages as Record<string, string> | undefined, ["typ", "datum", "thema", "ort", "weitere_informationen"]),
  });
  const forms: VeranstaltungAnlegenForms = { veranstaltungen };
  // the editor of a list is not a record of its own: the review and the success
  // page read the entries (PlanStep.review), never the half-filled editor
  const formList: StepForm[] = [veranstaltungen];
  // The owner's rules after the build (intent-policies.json): a fixed value
  // for a field this flow sets itself, a narrower or wider pick — read at
  // render time, so a change works on the running application.
  usePolicyVersion();
  const searches = {
  };
  // Whether a pick offers „Neu anlegen“ is the plan's call: off for the record
  // this flow changes, for multi picks, for a catalogue entity and for an
  // entity with its own flow. The page spreads `.select` and writes no `create=`.
  const picks = {
  };

  const plan: PlanStep[] = [
    {
      key: 'veranstaltungen', entity: 'veranstaltungen', form: veranstaltungen, label: nounOne('veranstaltungen', entityLabel('veranstaltungen')), primary: true,
      // the planner's assumptions that first act here — shown once with „Passt“ / „ändern“
      notices: () => [{"assumed": "je Typ", "id": "nummer-je-typ", "question": "Wird die Nummer je Typ gez\u00e4hlt?"}],
    },
  ];

  const submit = useJourneySubmit(servicePort, plan, { draftKey: 'veranstaltung-anlegen', ...(options.check ? { check: options.check } : {}), onSuccess: (r) => {
    // EF-51: a created or changed parent record keeps its pair of doors in step (made, closed, reopened)
    for (const [k, rec] of Object.entries(r.records)) {
      const ent = plan.find(s => s.key === k)?.entity;
      if (ent && Object.values(DOOR_PARENTS).some(d => d.entity === ent)) void syncDoorsAfterWrite(ent, rec.id, rec.fields);
    }
  } });

  // A typed field the plan prefills from the picked record (`user:from_pick`),
  // still the person's to change: filled once, only while empty (PV-12)
  const prefillFrom = (pickKey: string, rec: JourneyRecord) => {
    void pickKey; void rec;
  };

  // Opened with `?<field>=<value>` for a field this flow asks — a dashboard
  // link that pre-picks the event, a form that hands the question on (J-2):
  // a typed field takes the value while it is empty (a draft wins), a pick
  // loads the record, takes it into the pick and selects it WITH its name.
  // `initial` with a bare record id gets its name the same way.
  const [linkedParams] = useState(() => new URLSearchParams(window.location.hash.split('?')[1] ?? ''));
  useEffect(() => {
    let on = true;
    const coerce = (form: StepForm, key: string, raw: string): unknown => {
      const kind = form.rules[key]?.kind;
      if (kind === 'number') { const n = Number(raw); return Number.isFinite(n) ? n : raw; }
      if (kind === 'bool') return raw === 'true' || raw === '1' || raw === 'ja';
      return raw;
    };
    { const v = linkedParams.get('typ'); if (v !== null && isEmptyValue(veranstaltungen.get('typ'))) (veranstaltungen.set as (k: string, v: unknown) => void)('typ', coerce(veranstaltungen, 'typ', v)); }
    { const v = linkedParams.get('datum'); if (v !== null && isEmptyValue(veranstaltungen.get('datum'))) (veranstaltungen.set as (k: string, v: unknown) => void)('datum', coerce(veranstaltungen, 'datum', v)); }
    { const v = linkedParams.get('thema'); if (v !== null && isEmptyValue(veranstaltungen.get('thema'))) (veranstaltungen.set as (k: string, v: unknown) => void)('thema', coerce(veranstaltungen, 'thema', v)); }
    { const v = linkedParams.get('ort'); if (v !== null && isEmptyValue(veranstaltungen.get('ort'))) (veranstaltungen.set as (k: string, v: unknown) => void)('ort', coerce(veranstaltungen, 'ort', v)); }
    { const v = linkedParams.get('weitere_informationen'); if (v !== null && isEmptyValue(veranstaltungen.get('weitere_informationen'))) (veranstaltungen.set as (k: string, v: unknown) => void)('weitere_informationen', coerce(veranstaltungen, 'weitere_informationen', v)); }
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per link
  }, []);

  /** Props for a single-record pick step: {...flow.picks.x.select} {...flow.pick('x')} */
  const pick = (field: VeranstaltungAnlegenFieldKey) => {
    const owner = formList.find(f => f.keys.includes(field)) ?? formList[0];
    const search = (picks as Record<string, { labelOf(id: string): string | undefined; recordOf?(id: string): JourneyRecord | undefined }>)[field];
    return {
      selectedId: (typeof owner.get(field) === 'string' ? (owner.get(field) as string) : null) || null,
      // `field as never` collapsed the conditional SetArgs<E, never> to never and
      // no argument was assignable any more (tsc, live 23.09.2026); widen `set`
      // itself instead — the label stays a required third argument.
      onSelect: (id: string) => {
        (owner.set as (k: string, v: unknown, l?: string) => void)(field, id, search?.labelOf(id));
        const rec = search?.recordOf?.(id);
        if (rec) prefillFrom(field, rec);
      },
    };
  };
  /** Props for a multi-record pick step: {...flow.picks.x.select} {...flow.pickMany('x')} */
  const pickMany = (field: VeranstaltungAnlegenFieldKey) => {
    const owner = formList.find(f => f.keys.includes(field)) ?? formList[0];
    const search = (picks as Record<string, { labelOf(id: string): string | undefined }>)[field];
    return owner.records(field, id => search?.labelOf(id));
  };
  /** Validate every field the wizard asks in step `n` — for StepNav.onNext. */
  const validateStep = (n: number): boolean =>
    formList.every(f => f.validate(f.keys.filter(k => steps[k] === n)));
  const reset = () => { submit.reset(); formList.forEach(f => f.reset()); };

  return {
    slug: 'veranstaltung-anlegen' as const,
    draftKey: 'veranstaltung-anlegen' as const,    entity: 'veranstaltungen' as const,
    form: veranstaltungen,
    forms, formList, picks, submit, steps,    reviewStep: VERANSTALTUNGANLEGEN_REVIEW_STEP,
    pick, pickMany, validateStep, reset,    // the door the hook reads through — for what it does not own: availability
    // (useOccupancy(flow.port, …)), a count (useRecordCount(flow.port, …)). A page
    // importing servicePort next to the hook fails gate 3 (fewo 05.10.2026: the
    // gate taught useOccupancy(servicePort, …) and forbade servicePort at once)
    // READ ONLY (list, count, get): the hook's submit plan is the one way this flow
    // writes — `flow.port.create` / `.update` do not exist, in the type or at runtime.
    port: flowReadPort,
  };
}

export type VeranstaltungAnlegenFlow = ReturnType<typeof useVeranstaltungAnlegenFlow>;
