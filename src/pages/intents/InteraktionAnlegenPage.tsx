/**
 * Interaktion anlegen — 4-Schritt-Wizard.
 * Steps: 1) Veranstaltung wählen → 2) Titel oder Fragestellung → 3) Prompt am Anfang und am Ende → 4) Prüfen & anlegen.
 * Reads: veranstaltungen. Writes: interaktionen (via useInteraktionAnlegenFlow).
 * Composes: IntentWizardShell, EntitySelectStep, Bound, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { format } from 'date-fns';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { Bound } from '@/components/blocks/Bound';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldDate, fieldLookup } from '@/lib/journey';
import { useInteraktionAnlegenFlow } from '@/lib/journey/flows/InteraktionAnlegen';
import { tx } from '@/i18n';

export default function InteraktionAnlegenPage() {
  const [step, setStep] = useState(1);
  const flow = useInteraktionAnlegenFlow({
    steps: { veranstaltung: 1, titel: 2, prompt_am_anfang: 3, prompt_am_ende: 3 },
    items: {
      veranstaltung: r => {
        const datum = fieldDate(r, 'datum');
        const typ = fieldLookup(r, 'typ')?.label ?? '';
        const thema = fieldText(r, 'thema');
        const parts = [typ, datum ? format(new Date(datum), 'dd.MM.yyyy') : '', thema].filter(Boolean);
        return { id: r.id, title: fieldText(r, 'name') || typ, subtitle: parts.join(' · ') };
      },
    },
  });

  return (
    <IntentWizardShell
      title={tx('Interaktion anlegen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Lege zu einer Veranstaltung eine Interaktion mit Fragestellung und Prompts an.'),
        needs: [tx('Eine bestehende Veranstaltung'), tx('Titel oder Fragestellung')],
      }}
    >
      <WizardStep label={tx('Veranstaltung')} description={tx('Wähle die Veranstaltung, zu der die Interaktion gehört.')}>
        <EntitySelectStep
          {...flow.picks.veranstaltung.select}
          {...flow.pick('veranstaltung')}
          searchPlaceholder={tx('Name oder Thema …')}
        />
      </WizardStep>
      <WizardStep label={tx('Fragestellung')} description={tx('Gib den Titel oder die Fragestellung der Interaktion ein.')} needs={['veranstaltung']}>
        <div className="space-y-4">
          <Bound form={flow.forms.interaktionen} name="titel" />
          <StepNav onBack={() => setStep(1)} onNext={() => flow.validateStep(2)} nextStepLabel={tx('Prompts')} />
        </div>
      </WizardStep>
      <WizardStep label={tx('Prompts')} description={tx('Formuliere den Prompt am Anfang und den Prompt am Ende.')} needs={['titel']}>
        <div className="space-y-4">
          <Bound form={flow.forms.interaktionen} name="prompt_am_anfang" rows={5} />
          <Bound form={flow.forms.interaktionen} name="prompt_am_ende" rows={5} />
          <StepNav onBack={() => setStep(2)} onNext={() => flow.validateStep(3)} nextStepLabel={tx('Prüfen')} />
        </div>
      </WizardStep>
      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            whatHappensNext={tx('Die Interaktion steht danach für Rückmeldungen und die Zusammenfassung bereit.')}
          />
        )}
      </WizardStep>
      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          next={[
            { label: tx('Zusammenfassung erzeugen'), href: '#/intents/zusammenfassung-erzeugen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
