/**
 * Zusammenfassung erzeugen — 3-Schritt-Wizard.
 * Steps: 1) Interaktion wählen → 2) Zusammenfassung (Prompt am Anfang + Rückmeldungen + Prompt am Ende) prüfen und anpassen → 3) Prüfen & speichern.
 * Reads: interaktionen, rueckmeldungen (über flow.port). Writes: zusammenfassungen (über den Flow-Hook; ergebnis schreibt ein Werkzeug).
 * Composes: IntentWizardShell, EntitySelectStep, Bound, StepNav, SummaryStep, SuccessStep.
 */
import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { IconRefresh } from '@tabler/icons-react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { Bound } from '@/components/blocks/Bound';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldNumber, refFilter, useLiveList } from '@/lib/journey';
import type { JourneyRecord } from '@/lib/journey';
import { useZusammenfassungErzeugenFlow } from '@/lib/journey/flows/ZusammenfassungErzeugen';
import { tx } from '@/i18n';

function compileText(interaktion: JourneyRecord, rueckmeldungen: JourneyRecord[]): string {
  const anfang = fieldText(interaktion, 'prompt_am_anfang').trim();
  const ende = fieldText(interaktion, 'prompt_am_ende').trim();
  const titel = fieldText(interaktion, 'titel').trim();
  const lines = rueckmeldungen.map((r, i) => {
    const parts = [`${i + 1}. ${fieldText(r, 'antwort').trim()}`];
    const anmerkung = fieldText(r, 'anmerkung').trim();
    const prio = fieldNumber(r, 'bewertung_prio');
    const kuerzel = fieldText(r, 'kuerzel').trim();
    if (anmerkung) parts.push(`   Anmerkung: ${anmerkung}`); /* i18n-exempt */
    if (prio !== null) parts.push(`   Bewertung/Priorität: ${prio}`); /* i18n-exempt */
    if (kuerzel) parts.push(`   Kürzel: ${kuerzel}`); /* i18n-exempt */
    return parts.join('\n');
  });
  return [
    anfang,
    `Fragestellung: ${titel}`, /* i18n-exempt */
    `Rückmeldungen:\n${lines.length ? lines.join('\n\n') : '(keine)'}`, /* i18n-exempt */
    ende,
  ].filter(Boolean).join('\n\n');
}

export default function ZusammenfassungErzeugenPage() {
  const [step, setStep] = useState(1);
  const flow = useZusammenfassungErzeugenFlow({
    steps: { interaktion: 1, zusammenfassung: 2 },
    items: {
      interaktion: r => ({ id: r.id, title: fieldText(r, 'titel') }),
    },
  });
  const form = flow.forms.zusammenfassungen;
  const interaktionId = (form.get('interaktion') as string | null) || null;

  const [interaktion, setInteraktion] = useState<JourneyRecord | null>(null);
  useEffect(() => {
    let alive = true;
    setInteraktion(null);
    if (!interaktionId) return;
    flow.port.get('interaktionen', interaktionId).then(r => { if (alive) setInteraktion(r); }).catch(() => undefined);
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interaktionId]);

  const rueck = useLiveList(flow.port, 'rueckmeldungen', {
    intervalMs: 0,
    enabled: Boolean(interaktionId),
    list: { filter: interaktionId ? refFilter('interaktion', interaktionId) : undefined },
  });

  const compiled = useMemo(
    () => (interaktion && rueck.loaded ? compileText(interaktion, rueck.records) : null),
    [interaktion, rueck.loaded, rueck.records],
  );

  useEffect(() => {
    if (compiled) form.prefill('zusammenfassung', compiled);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compiled]);

  return (
    <IntentWizardShell
      title={tx('Zusammenfassung erzeugen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Rückmeldungen einer Interaktion als Text für ein Sprachmodell zusammenstellen.'),
        needs: [tx('Eine Interaktion mit Rückmeldungen')],
      }}
    >
      <WizardStep label={tx('Interaktion')} description={tx('Zu welcher Interaktion soll die Zusammenfassung entstehen?')}>
        <EntitySelectStep
          {...flow.picks.interaktion.select}
          {...flow.pick('interaktion')}
          searchPlaceholder={tx('Titel suchen …')}
        />
      </WizardStep>
      <WizardStep
        label={tx('Zusammenfassung')}
        description={tx('Prompt, Rückmeldungen und Prompt am Ende sind schon zusammengestellt — passe den Text bei Bedarf an.')}
        needs={['interaktion']}
      >
        <div className="space-y-4">
          {rueck.loaded && (
            <p className="text-sm text-muted-foreground">
              {tx`${rueck.records.length} Rückmeldungen übernommen`}
            </p>
          )}
          <Bound form={form} name="zusammenfassung" rows={16} />
          <div>
            <Button
              type="button"
              variant="outline"
              disabled={!compiled}
              onClick={() => { if (compiled) form.set('zusammenfassung', compiled); }}
            >
              <IconRefresh size={16} className="shrink-0" />
              <span className="ml-2">{tx('Neu zusammenführen')}</span>
            </Button>
          </div>
          <StepNav
            onBack={() => setStep(1)}
            onNext={() => flow.validateStep(2)}
            nextStepLabel={tx('Prüfen')}
          />
        </div>
      </WizardStep>
      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            whatHappensNext={tx('Die Zusammenfassung wird gespeichert, danach entsteht das Ergebnis per Sprachmodell.')}
          />
        )}
      </WizardStep>
      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          next={[
            { label: tx('Interaktion anlegen'), href: '#/intents/interaktion-anlegen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
