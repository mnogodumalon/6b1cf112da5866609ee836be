import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { IconCalendar, IconMapPin, IconMessageCircle, IconPlus, IconSparkles, IconStar, IconCalendarEvent } from '@tabler/icons-react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import type { Veranstaltungen } from '@/types/app';
import type { EnrichedInteraktionen, EnrichedRueckmeldungen, EnrichedZusammenfassungen } from '@/types/enriched';
import { LOOKUP_OPTIONS } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';
import { formatDate, formatDateTime, lookupKey } from '@/lib/formatters';
import { tx, appLabel, dateFnsLocale } from '@/i18n';
import { gruss, namen, useClock } from '@/lib/polish';
import { countOf } from '@/config/plan';
import { Button } from '@/components/ui/button';
import { DashboardGrid } from '@/components/DashboardGrid';
import { WorkList } from '@/components/WorkList';
import { HeroBanner } from '@/components/HeroBanner';
import { StatStrip, StatStripItem } from '@/components/StatCard';
import { ToolButton } from '@/components/ToolButton';
import { RecordDoorLink } from '@/components/widgets/RecordDoorLink';

type Filter = 'all' | 'open' | 'noResult' | 'today';

const FLOW_VERANSTALTUNG = '#/intents/veranstaltung-anlegen';
const FLOW_INTERAKTION = '#/intents/interaktion-anlegen';
const FLOW_ZUSAMMENFASSUNG = '#/intents/zusammenfassung-erzeugen';

const goTo = (hash: string) => () => { window.location.hash = hash; };

function veranstaltungName(v: Veranstaltungen): string {
  return v.fields.name || `${v.fields.typ?.label ?? ''} ${v.fields.nummer ?? ''}`.trim() || '—';
}

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const { veranstaltungen, forbidden } = data;
  const crud = useEntityCrud(data, {
    footer: (top) => top.type === 'interaktionen'
      ? { label: tx('Zusammenfassung erzeugen'), onClick: goTo(FLOW_ZUSAMMENFASSUNG) }
      : undefined,
  });
  const interaktionen: EnrichedInteraktionen[] = crud.enriched.interaktionen;
  const rueckmeldungen: EnrichedRueckmeldungen[] = crud.enriched.rueckmeldungen;
  const zusammenfassungen: EnrichedZusammenfassungen[] = crud.enriched.zusammenfassungen;

  const clock = useClock();
  const todayKey = format(clock, 'yyyy-MM-dd');
  const [filter, setFilter] = useState<Filter>('all');
  const [typ, setTyp] = useState<string>('all');
  const [showAll, setShowAll] = useState(false);

  const model = useMemo(() => {
    const fbByIa = new Map<string, EnrichedRueckmeldungen[]>();
    for (const r of rueckmeldungen) {
      const id = extractRecordId(r.fields.interaktion);
      if (!id) continue;
      const arr = fbByIa.get(id) ?? [];
      arr.push(r);
      fbByIa.set(id, arr);
    }
    const sumByIa = new Map<string, EnrichedZusammenfassungen[]>();
    for (const z of zusammenfassungen) {
      const id = extractRecordId(z.fields.interaktion);
      if (!id) continue;
      const arr = sumByIa.get(id) ?? [];
      arr.push(z);
      sumByIa.set(id, arr);
    }
    for (const arr of sumByIa.values()) {
      arr.sort((a, b) => (b.fields.zeitstempel ?? b.createdat).localeCompare(a.fields.zeitstempel ?? a.createdat));
    }
    const dayOf = (r: EnrichedRueckmeldungen) => (r.fields.zeitstempel ?? r.createdat ?? '').slice(0, 10);
    const rows = interaktionen.map(i => {
      const fb = fbByIa.get(i.record_id) ?? [];
      const sums = sumByIa.get(i.record_id) ?? [];
      const rated = fb.filter(f => typeof f.fields.bewertung_prio === 'number');
      const avg = rated.length ? rated.reduce((s, f) => s + (f.fields.bewertung_prio ?? 0), 0) / rated.length : null;
      return {
        ia: i,
        fb,
        sums,
        latest: sums[0],
        avg,
        todayCount: fb.filter(f => dayOf(f) === todayKey).length,
      };
    });
    return rows;
  }, [interaktionen, rueckmeldungen, zusammenfassungen, todayKey]);

  const rowsByVa = useMemo(() => {
    const m = new Map<string, typeof model>();
    for (const row of model) {
      const id = extractRecordId(row.ia.fields.veranstaltung);
      if (!id) continue;
      const arr = m.get(id) ?? [];
      arr.push(row);
      m.set(id, arr);
    }
    return m;
  }, [model]);

  const isOpen = (r: (typeof model)[number]) => r.fb.length > 0 && r.sums.length === 0;
  const noResult = (r: (typeof model)[number]) => !!r.latest && !r.latest.fields.ergebnis?.trim();
  const matches = (r: (typeof model)[number]) =>
    filter === 'all' ? true : filter === 'open' ? isOpen(r) : filter === 'noResult' ? noResult(r) : r.todayCount > 0;

  const openRows = model.filter(isOpen);
  const noResultRows = model.filter(noResult);
  const todayRows = model.filter(r => r.todayCount > 0);
  const todayTotal = todayRows.reduce((s, r) => s + r.todayCount, 0);

  const sortedVa = useMemo(
    () => [...veranstaltungen].sort((a, b) =>
      (b.fields.datum ?? b.createdat).localeCompare(a.fields.datum ?? a.createdat)),
    [veranstaltungen],
  );
  const visibleVa = sortedVa.filter(v => {
    if (typ !== 'all' && lookupKey(v.fields.typ) !== typ) return false;
    if (filter === 'all') return true;
    return (rowsByVa.get(v.record_id) ?? []).some(matches);
  });
  const shownVa = showAll ? visibleVa : visibleVa.slice(0, 5);

  const latestFeedback = useMemo(
    () => [...rueckmeldungen]
      .sort((a, b) => (b.fields.zeitstempel ?? b.createdat).localeCompare(a.fields.zeitstempel ?? a.createdat))
      .slice(0, 6),
    [rueckmeldungen],
  );
  const iaById = useMemo(() => new Map(interaktionen.map(i => [i.record_id, i])), [interaktionen]);

  const typOptions = LOOKUP_OPTIONS['veranstaltungen']?.typ ?? [];
  const usedTypes = typOptions.filter(o => veranstaltungen.some(v => lookupKey(v.fields.typ) === o.key));

  // context line — names in every branch
  let context: string;
  if (veranstaltungen.length === 0) {
    context = tx('Leg deine erste Veranstaltung an — der Name entsteht automatisch aus Typ und Nummer.');
  } else if (openRows.length === 1) {
    context = tx`${namen(openRows.map(r => r.ia.fields.titel ?? ''))} wartet auf eine Zusammenfassung.`;
  } else if (openRows.length > 1) {
    context = tx`${namen(openRows.map(r => r.ia.fields.titel ?? ''))} warten auf eine Zusammenfassung.`;
  } else if (latestFeedback[0]) {
    const f = latestFeedback[0];
    context = tx`Zuletzt hat ${f.fields.kuerzel || tx('jemand')} bei „${f.interaktionName}“ geantwortet.`;
  } else {
    context = tx('Noch keine Rückmeldungen — teile den QR-Code einer Interaktion mit den Teilnehmern.');
  }

  const toggle = (f: Filter) => setFilter(cur => (cur === f ? 'all' : f));

  const hero = veranstaltungen.length === 0 ? (
    <HeroBanner
      icon={<IconCalendarEvent size={18} />}
      action={{ label: tx('Erste Veranstaltung anlegen'), onClick: goTo(FLOW_VERANSTALTUNG) }}
    >
      {tx('Noch nichts da: Lege eine Veranstaltung an, füge Interaktionen hinzu und sammle Rückmeldungen ein.')}
    </HeroBanner>
  ) : undefined;

  const kpis = veranstaltungen.length === 0 ? undefined : (
    <StatStrip>
      <StatStripItem
        title={tx('Bereit zum Zusammenfassen')}
        value={openRows.length}
        icon={<IconSparkles size={16} className="text-muted-foreground" />}
        tone={openRows.length > 0 ? 'primary' : 'default'}
        onClick={() => toggle('open')}
        active={filter === 'open'}
      />
      <StatStripItem
        title={tx('Ergebnis fehlt')}
        value={noResultRows.length}
        icon={<IconStar size={16} className="text-muted-foreground" />}
        tone={noResultRows.length > 0 ? 'warning' : 'default'}
        onClick={() => toggle('noResult')}
        active={filter === 'noResult'}
      />
      <StatStripItem
        title={tx('Rückmeldungen heute')}
        value={todayTotal}
        icon={<IconMessageCircle size={16} className="text-muted-foreground" />}
        onClick={() => toggle('today')}
        active={filter === 'today'}
      />
    </StatStrip>
  );

  const primary = (
    <section className="rounded-[27px] bg-card shadow-sm overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 p-4 border-b border-border">
        <h2 className="text-lg font-semibold tracking-tight mr-auto">{appLabel('veranstaltungen')}</h2>
        <div className="flex flex-wrap gap-1.5">
          {usedTypes.length > 1 && (
            <button
              type="button"
              onClick={() => setTyp('all')}
              className={`rounded-full px-3 py-1 text-xs font-medium border ${typ === 'all' ? 'bg-primary text-primary-foreground border-primary' : 'bg-card text-muted-foreground border-border hover:bg-muted'}`}
            >
              {tx('Alle')}
            </button>
          )}
          {usedTypes.length > 1 && usedTypes.map(o => (
            <button
              key={o.key}
              type="button"
              onClick={() => setTyp(t => (t === o.key ? 'all' : o.key))}
              className={`rounded-full px-3 py-1 text-xs font-medium border ${typ === o.key ? 'bg-primary text-primary-foreground border-primary' : 'bg-card text-muted-foreground border-border hover:bg-muted'}`}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      {shownVa.length === 0 ? (
        <p className="p-6 text-sm text-muted-foreground">
          {veranstaltungen.length === 0
            ? tx('Noch keine Veranstaltung angelegt.')
            : tx('Keine Veranstaltung passt zum gewählten Filter.')}
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {shownVa.map(v => {
            const rows = (rowsByVa.get(v.record_id) ?? []).filter(r => filter === 'all' || matches(r));
            return (
              <li key={v.record_id} className="p-4 space-y-3">
                <div className="flex flex-wrap items-start gap-2">
                  <button
                    type="button"
                    onClick={() => crud.veranstaltungen.openDetail(v)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="font-semibold truncate">{veranstaltungName(v)}</div>
                    <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                      {v.fields.datum && (
                        <span className="inline-flex items-center gap-1">
                          <IconCalendar size={12} className="shrink-0" />
                          {format(new Date(v.fields.datum), 'PPP', { locale: dateFnsLocale() })}
                        </span>
                      )}
                      {v.fields.ort && (
                        <span className="inline-flex items-center gap-1 min-w-0">
                          <IconMapPin size={12} className="shrink-0" />
                          <span className="truncate">{v.fields.ort}</span>
                        </span>
                      )}
                      {v.fields.thema && <span className="truncate">{v.fields.thema}</span>}
                    </div>
                  </button>
                  <Button asChild size="sm" variant="outline">
                    <a href={FLOW_INTERAKTION}>
                      <IconPlus size={14} className="shrink-0" />
                      <span>{tx('Interaktion')}</span>
                    </a>
                  </Button>
                </div>

                {rows.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {(rowsByVa.get(v.record_id) ?? []).length === 0
                      ? tx('Noch keine Interaktion — lege die erste Fragestellung an.')
                      : tx('Keine Interaktion passt zum Filter.')}
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {rows.map(r => (
                      <li key={r.ia.record_id} className="rounded-2xl border border-border p-3 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => crud.interaktionen.openDetail(r.ia)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <div className="font-medium truncate">{r.ia.fields.titel ?? '—'}</div>
                            <div className="text-xs text-muted-foreground">
                              {countOf('rueckmeldungen', r.fb.length, appLabel('rueckmeldungen'))}
                              {r.avg !== null && <> · Ø {r.avg.toFixed(1)}</>}
                              {r.todayCount > 0 && <> · {tx`${r.todayCount} heute`}</>}
                            </div>
                          </button>
                          <div className="flex flex-wrap items-center gap-2">
                            <RecordDoorLink page="rueckmeldung-geben" recordId={r.ia.record_id} />
                            <Button asChild size="sm" variant={r.fb.length > 0 ? 'default' : 'outline'}>
                              <a href={FLOW_ZUSAMMENFASSUNG}>
                                <IconSparkles size={14} className="shrink-0" />
                                <span>{tx('Zusammenfassung erzeugen')}</span>
                              </a>
                            </Button>
                          </div>
                        </div>

                        {r.latest && (
                          <div className="rounded-xl bg-muted/50 p-2.5 text-sm space-y-1.5">
                            <button
                              type="button"
                              onClick={() => crud.zusammenfassungen.openDetail(r.latest!)}
                              className="block w-full text-left"
                            >
                              <div className="text-xs text-muted-foreground">
                                {tx('Zusammenfassung')} · {formatDateTime(r.latest.fields.zeitstempel ?? r.latest.createdat)}
                              </div>
                              {r.latest.fields.ergebnis?.trim() ? (
                                <p className="line-clamp-3 whitespace-pre-line">{r.latest.fields.ergebnis}</p>
                              ) : (
                                <p className="text-muted-foreground">{tx('Noch kein Ergebnis eingetragen.')}</p>
                              )}
                            </button>
                            {!r.latest.fields.ergebnis?.trim() && (
                              <ToolButton
                                tool="ergebnis-per-sprachmodell"
                                recordId={r.latest.record_id}
                                label={tx('Ergebnis mit Sprachmodell erstellen')}
                              />
                            )}
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {visibleVa.length > 5 && (
        <div className="p-3 border-t border-border text-center">
          <Button variant="ghost" size="sm" onClick={() => setShowAll(s => !s)}>
            {showAll ? tx('Weniger anzeigen') : tx`Alle ${visibleVa.length} anzeigen`}
          </Button>
        </div>
      )}
    </section>
  );

  const aside = (
    <>
      <WorkList
        title={tx('Zuletzt eingegangen')}
        max={6}
        items={latestFeedback.map(f => ({
          id: f.record_id,
          title: f.fields.antwort?.split('\n')[0] || '—',
          secondLine: (
            <>
              <span className="font-medium">{f.fields.kuerzel || tx('anonym')}</span>
              <span className="text-muted-foreground"> · {f.interaktionName} · {formatDateTime(f.fields.zeitstempel ?? f.createdat)}</span>
            </>
          ),
          action: { label: tx('Zusammenfassen'), onClick: goTo(FLOW_ZUSAMMENFASSUNG) },
        }))}
        onItemClick={id => {
          const rec = rueckmeldungen.find(x => x.record_id === id);
          if (rec) crud.rueckmeldungen.openDetail(rec);
        }}
        empty={{ text: tx('Noch keine Rückmeldungen — teile den QR-Code einer Interaktion.') }}
      />
      {!forbidden.includes('zusammenfassungen') && (
        <WorkList
          title={tx('Ergebnis ausstehend')}
          max={5}
          items={noResultRows.map(r => ({
            id: r.latest!.record_id,
            title: r.ia.fields.titel ?? '—',
            secondLine: (
              <span className="text-muted-foreground">
                {tx('Zusammenfassung vom')} {formatDate((r.latest!.fields.zeitstempel ?? r.latest!.createdat).slice(0, 10))}
              </span>
            ),
            action: crud.zusammenfassungen.canWrite
              ? { label: tx('Ergebnis eintragen'), onClick: () => crud.zusammenfassungen.openEdit(r.latest!) }
              : undefined,
          }))}
          onItemClick={id => {
            const rec = zusammenfassungen.find(x => x.record_id === id);
            if (rec) crud.zusammenfassungen.openDetail(rec);
          }}
          empty={{
            text: tx('Alle Zusammenfassungen haben ein Ergebnis.'),
            action: { label: tx('Zusammenfassung erzeugen'), onClick: goTo(FLOW_ZUSAMMENFASSUNG) },
          }}
        />
      )}
    </>
  );

  // keep iaById referenced for the overlay-free lookups of future rows
  void iaById;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">{gruss(clock)}</h1>
          <p className="text-sm text-muted-foreground">{context}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm">
            <a href={FLOW_VERANSTALTUNG}>
              <IconPlus size={14} className="shrink-0" />
              <span>{tx('Veranstaltung anlegen')}</span>
            </a>
          </Button>
        </div>
      </header>

      <DashboardGrid variant="split" hero={hero} kpis={kpis} aside={aside} primary={primary} />
      {crud.surfaces}
    </div>
  );
}
