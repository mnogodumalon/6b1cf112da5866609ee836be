import type { Interaktionen, Veranstaltungen, Rueckmeldungen, Zusammenfassungen } from '@/types/app';
import { APP_IDS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import {
  RecordSection, RecordField, RecordRelation, RecordAttachments,
} from '@/components/widgets/RecordView';
import { t, appLabel, fieldLabel } from '@/i18n';
import { SatelliteSection } from '@/components/SatelliteSection';
import { usePermissions } from '@/lib/permissions';
import { displayNameOf, displayPart } from '@/lib/journey/rules';

export interface InteraktionenDetailsProps {
  /** Der Record — enriched oder roh; alle Felder werden hier gerendert. */
  record: Interaktionen;
  /** N:1-Ziel „Veranstaltungen": volle Liste (Hook-Array) — der Block löst Name + Schlüsselfelder selbst auf. */
  veranstaltungenList: Veranstaltungen[];
  /** Klick auf die Veranstaltungen-Relation → overlay.push auf dessen Detail. */
  onOpenVeranstaltungen?: (record: Veranstaltungen) => void;
  /** 1:N „Rückmeldungen" (interaktion): VOLLE Liste — der Block filtert auf diesen Record. */
  rueckmeldungenList: Rueckmeldungen[];
  /** Zeilen-Klick → overlay.push auf das Rueckmeldungen-Detail (nie der Edit-Dialog). */
  onOpenRueckmeldungen: (record: Rueckmeldungen) => void;
  /** Kontextuelles „+": öffnet den Rueckmeldungen-Dialog mit diesem Record vorgesetzt. */
  onAddRueckmeldungen?: () => void;
  /** 1:N „Zusammenfassungen" (interaktion): VOLLE Liste — der Block filtert auf diesen Record. */
  zusammenfassungenList: Zusammenfassungen[];
  /** Zeilen-Klick → overlay.push auf das Zusammenfassungen-Detail (nie der Edit-Dialog). */
  onOpenZusammenfassungen: (record: Zusammenfassungen) => void;
  /** Kontextuelles „+": öffnet den Zusammenfassungen-Dialog mit diesem Record vorgesetzt. */
  onAddZusammenfassungen?: () => void;
}

export function InteraktionenDetails({
  record,
  veranstaltungenList,
  onOpenVeranstaltungen,
  rueckmeldungenList,
  onOpenRueckmeldungen,
  onAddRueckmeldungen,
  zusammenfassungenList,
  onOpenZusammenfassungen,
  onAddZusammenfassungen,
}: InteraktionenDetailsProps) {
  // attachments are a write to this record — read-only without the platform right
  const perms = usePermissions();
  const veranstaltungTarget = veranstaltungenList.find(r => r.record_id === extractRecordId(record.fields.veranstaltung));
  return (
    <>
      <RecordSection title={t('details')} cols={2}>
        <RecordField label={fieldLabel('interaktionen', 'titel')} value={record.fields.titel} format="text" />
        <RecordField label={fieldLabel('interaktionen', 'prompt_am_anfang')} value={record.fields.prompt_am_anfang} format="longtext" className="md:col-span-2" />
        <RecordField label={fieldLabel('interaktionen', 'prompt_am_ende')} value={record.fields.prompt_am_ende} format="longtext" className="md:col-span-2" />
      </RecordSection>

      {/* N:1 — verknüpfte Records: IMMER klickbar, nie eine Text-Sackgasse. */}
      <RecordSection title={t('relations')} cols={1}>
        <RecordRelation
          label={fieldLabel('interaktionen', 'veranstaltung')}
          name={veranstaltungTarget ? (displayNameOf('veranstaltungen', veranstaltungTarget.fields as Record<string, unknown>) || '—') : '—'}
          meta={[veranstaltungTarget?.fields.thema, veranstaltungTarget?.fields.ort].filter(Boolean).join(' · ') || undefined}
          onClick={veranstaltungTarget && onOpenVeranstaltungen ? () => onOpenVeranstaltungen!(veranstaltungTarget!) : undefined}
        />
      </RecordSection>

      <SatelliteSection
        title={appLabel('rueckmeldungen')}
        items={rueckmeldungenList.filter(r => extractRecordId(r.fields.interaktion) === record.record_id)}
        map={r => ({ name: displayNameOf('rueckmeldungen', r.fields as Record<string, unknown>) || appLabel('rueckmeldungen'), meta: displayPart(r.fields.zeitstempel) })}
        onOpen={onOpenRueckmeldungen}
        onAdd={onAddRueckmeldungen}
        getKey={r => r.record_id}
      />

      <SatelliteSection
        title={appLabel('zusammenfassungen')}
        items={zusammenfassungenList.filter(r => extractRecordId(r.fields.interaktion) === record.record_id)}
        map={r => ({ name: displayNameOf('zusammenfassungen', r.fields as Record<string, unknown>) || appLabel('zusammenfassungen'), meta: displayPart(r.fields.zeitstempel) })}
        onOpen={onOpenZusammenfassungen}
        onAdd={onAddZusammenfassungen}
        getKey={r => r.record_id}
      />

      <RecordAttachments appId={APP_IDS.INTERAKTIONEN} recordId={record.record_id} readOnly={!perms.canWrite('interaktionen')} />
    </>
  );
}
