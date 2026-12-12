import type { Rueckmeldungen, Interaktionen } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf } from '@/lib/journey/rules';

export interface RueckmeldungenDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Rueckmeldungen;
  /** N:1-Ziel „Interaktionen": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  interaktionenList: Interaktionen[];
  /** Klick auf die Interaktionen-Relation → overlay.push auf dessen Detail. */
  onOpenInteraktionen?: (record: Interaktionen) => void;
}

export function RueckmeldungenDetails({
  record,
  interaktionenList,
  onOpenInteraktionen,
}: RueckmeldungenDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  const interaktionTarget = interaktionenList.find(r => r.record_id === extractRecordId(record.fields.interaktion));
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('rueckmeldungen', 'zeitstempel')} value={record.fields.zeitstempel} format="datetime" />
        <RecordField label={fieldLabel('rueckmeldungen', 'antwort')} value={record.fields.antwort} format="longtext" className="md:col-span-2" />
        <RecordField label={fieldLabel('rueckmeldungen', 'anmerkung')} value={record.fields.anmerkung} format="longtext" className="md:col-span-2" />
        <RecordField label={fieldLabel('rueckmeldungen', 'bewertung_prio')} value={record.fields.bewertung_prio} format="text" />
        <RecordField label={fieldLabel('rueckmeldungen', 'kuerzel')} value={record.fields.kuerzel} format="text" />
        <RecordField label={fieldLabel('rueckmeldungen', 'email')} value={record.fields.email} format="email" />
      </RecordSection>

      {/* N:1 — verknüpfte Records: IMMER klickbar, nie eine Text-Sackgasse. */}
      <RecordSection title={t('relations')} cols={1}>
        <RecordRelation
          label={fieldLabel('rueckmeldungen', 'interaktion')}
          name={interaktionTarget ? (displayNameOf('interaktionen', interaktionTarget.fields as Record<string, unknown>) || '—') : '—'}
          meta={undefined}
          onClick={interaktionTarget && onOpenInteraktionen ? () => onOpenInteraktionen!(interaktionTarget!) : undefined}
        />
      </RecordSection>

      <RecordAttachments appId={APP_IDS.RUECKMELDUNGEN} recordId={record.record_id} readOnly={!perms.canWrite('rueckmeldungen')} />
    </>
  );
}
