import type { EnrichedInteraktionen, EnrichedRueckmeldungen, EnrichedZusammenfassungen } from '@/types/enriched';
import type { Interaktionen, Rueckmeldungen, Veranstaltungen, Zusammenfassungen } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import { displayPart } from '@/lib/journey/rules';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveDisplay(url: unknown, map: Map<string, any>, ...fields: string[]): string {
  if (!url) return '';
  const id = extractRecordId(url);
  if (!id) return '';
  const r = map.get(id);
  if (!r) return '';
  return fields.map(f => displayPart(r.fields[f])).filter(Boolean).join(' ').trim();
}

interface InteraktionenMaps {
  veranstaltungenMap: Map<string, Veranstaltungen>;
}

export function enrichInteraktionen(
  interaktionen: Interaktionen[],
  maps: InteraktionenMaps
): EnrichedInteraktionen[] {
  return interaktionen.map(r => ({
    ...r,
    veranstaltungName: resolveDisplay(r.fields.veranstaltung, maps.veranstaltungenMap, 'name'),
  }));
}

interface RueckmeldungenMaps {
  interaktionenMap: Map<string, Interaktionen>;
}

export function enrichRueckmeldungen(
  rueckmeldungen: Rueckmeldungen[],
  maps: RueckmeldungenMaps
): EnrichedRueckmeldungen[] {
  return rueckmeldungen.map(r => ({
    ...r,
    interaktionName: resolveDisplay(r.fields.interaktion, maps.interaktionenMap, 'titel'),
  }));
}

interface ZusammenfassungenMaps {
  interaktionenMap: Map<string, Interaktionen>;
}

export function enrichZusammenfassungen(
  zusammenfassungen: Zusammenfassungen[],
  maps: ZusammenfassungenMaps
): EnrichedZusammenfassungen[] {
  return zusammenfassungen.map(r => ({
    ...r,
    interaktionName: resolveDisplay(r.fields.interaktion, maps.interaktionenMap, 'titel'),
  }));
}
