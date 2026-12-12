import { lookupLabel } from '@/i18n';

// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
/** A raw record URL (applookup reference). NEVER render this directly
 *  in JSX — it is a URL, not a display value. Show the enriched `*Name`
 *  field or resolve it via the entity map instead. Assignable to/from
 *  string everywhere; the `& {}` keeps the alias NAME visible in tsc
 *  error messages (a plain primitive alias gets normalized away). */
export type RecordUrl = string & {};
export type GeoLocation = { lat: number; long: number; info?: string };
/** A geo value as the REST API takes it on WRITE: `info` is required there
 *  (400 illegal_field_value "must contain the key 'info'" without it). A point
 *  nobody named — the device's position, a map click — is named by its
 *  coordinates. Every write path calls this (service, public client); anything
 *  that is not a point passes through untouched. */
export function geoForWire(v: unknown): unknown {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return v;
  const g = v as { lat?: unknown; long?: unknown; info?: unknown };
  if (typeof g.lat !== 'number' || typeof g.long !== 'number') return v;
  if (typeof g.info === 'string' && g.info.trim()) return v;
  return { ...g, info: `${g.lat.toFixed(5)}, ${g.long.toFixed(5)}` };
}

export type AttachmentType = 'file' | 'note' | 'url' | 'json';
export interface Attachment {
  id: string;
  type: AttachmentType;
  label: string | null;
  value: string | null;
  active: boolean;
  createdat?: string | null;
  updatedat?: string | null;
}

export interface AttachmentInput {
  type: AttachmentType;
  label?: string;
  value: string;
  active?: boolean;
}

export interface Veranstaltungen {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    typ?: LookupValue;
    nummer?: number;
    name?: string;
    datum?: string; // Format: YYYY-MM-DD oder ISO String
    thema?: string;
    ort?: string;
    weitere_informationen?: string;
  };
}

export interface Interaktionen {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    veranstaltung?: RecordUrl; // applookup -> URL zu 'Veranstaltungen' Record
    titel?: string;
    prompt_am_anfang?: string;
    prompt_am_ende?: string;
  };
}

export interface Rueckmeldungen {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    interaktion?: RecordUrl; // applookup -> URL zu 'Interaktionen' Record
    zeitstempel?: string; // Format: YYYY-MM-DD oder ISO String
    antwort?: string;
    anmerkung?: string;
    bewertung_prio?: number;
    kuerzel?: string;
    email?: string;
  };
}

export interface Zusammenfassungen {
  record_id: string;
  /** The API field. */
  created_at: string;
  updated_at: string | null;
  /** Alias of created_at, filled by the read helpers. The API sends
   *  snake_case only — reading `createdat` off a raw record yields
   *  undefined, which type-checks and then crashes at runtime. */
  createdat: string;
  updatedat: string | null;
  fields: {
    zeitstempel?: string; // Format: YYYY-MM-DD oder ISO String
    interaktion?: RecordUrl; // applookup -> URL zu 'Interaktionen' Record
    zusammenfassung?: string;
    ergebnis?: string;
  };
}

export const APP_IDS = {
  VERANSTALTUNGEN: '6b1cf0f7c5c98eae191fd839',
  INTERAKTIONEN: '6b1cf0fb366aa8f4b91b583b',
  RUECKMELDUNGEN: '6b1cf0fcbbec54794b5db8d3',
  ZUSAMMENFASSUNGEN: '6b1cf0fc957d4be06f2a8e46',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'veranstaltungen': {
    typ: [{ key: "vorbereitungen", get label() { return lookupLabel('veranstaltungen', 'typ', "vorbereitungen") ?? "Vorbereitungen"; } }, { key: "erwartungen", get label() { return lookupLabel('veranstaltungen', 'typ', "erwartungen") ?? "Erwartungen"; } }, { key: "ideen", get label() { return lookupLabel('veranstaltungen', 'typ', "ideen") ?? "Ideen"; } }, { key: "impulse", get label() { return lookupLabel('veranstaltungen', 'typ', "impulse") ?? "Impulse"; } }, { key: "fragen", get label() { return lookupLabel('veranstaltungen', 'typ', "fragen") ?? "Fragen"; } }, { key: "finale_statements", get label() { return lookupLabel('veranstaltungen', 'typ', "finale_statements") ?? "Finale Statements"; } }],
  },
};

// Optimistic LookupValue writes: never re-type a label — resolve the schema
// option instead (its label is a locale-aware getter; falls back to the key).
// WRONG: status: { key: 'offen', label: 'Offen' }   (frozen in one language)
// RIGHT: status: lookupOption('<appKey>', 'status', 'offen')
export function lookupOption(app: string, field: string, key: string): LookupValue {
  return LOOKUP_OPTIONS[app]?.[field]?.find(o => o.key === key) ?? { key, label: key };
}

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'veranstaltungen': {
    'typ': 'lookup/select',
    'nummer': 'number',
    'name': 'string/text',
    'datum': 'date/datetimeminute',
    'thema': 'string/text',
    'ort': 'string/text',
    'weitere_informationen': 'string/textarea',
  },
  'interaktionen': {
    'veranstaltung': 'applookup/select',
    'titel': 'string/text',
    'prompt_am_anfang': 'string/textarea',
    'prompt_am_ende': 'string/textarea',
  },
  'rueckmeldungen': {
    'interaktion': 'applookup/select',
    'zeitstempel': 'date/datetimeminute',
    'antwort': 'string/textarea',
    'anmerkung': 'string/textarea',
    'bewertung_prio': 'number',
    'kuerzel': 'string/text',
    'email': 'string/email',
  },
  'zusammenfassungen': {
    'zeitstempel': 'date/datetimeminute',
    'interaktion': 'applookup/select',
    'zusammenfassung': 'string/textarea',
    'ergebnis': 'string/textarea',
  },
};

export const HUB_TOPOLOGY: Record<string, { field: string; entity: string }[]> = {
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateVeranstaltungen = StripLookup<Veranstaltungen['fields']>;
export type CreateInteraktionen = StripLookup<Interaktionen['fields']>;
export type CreateRueckmeldungen = StripLookup<Rueckmeldungen['fields']>;
export type CreateZusammenfassungen = StripLookup<Zusammenfassungen['fields']>;