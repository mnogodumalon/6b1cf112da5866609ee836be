/**
 * Veranstaltung anlegen — 2-Schritt-Wizard plus Prüfen.
 * Steps: 1) Typ wählen → 2) Datum, Thema, Ort, weitere Infos (optional) → 3) Prüfen & anlegen.
 * Reads: —. Writes: veranstaltungen (typ, datum, thema, ort, weitere_informationen); Name und Nummer entstehen automatisch.
 * Composes: IntentWizardShell, Bound, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { Bound } from '@/components/blocks/Bound';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { useVeranstaltungAnlegenFlow } from '@/lib/journey/flows/VeranstaltungAnlegen';
import { tx } from '@/i18n';

export default function VeranstaltungAnlegenPage() {
  const [step, setStep] = useState(1);
  const flow = useVeranstaltungAnlegenFlow({
    steps: { typ: 1, datum: 2, thema: 2, ort: 2, weitere_informationen: 2 },
  });

  return (
    <IntentWizardShell
      title={tx('Veranstaltung anlegen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Lege eine Veranstaltung mit Typ und optionalen Angaben an.'),
        needs: [tx('Typ der Veranstaltung')],
      }}
    >
      <WizardStep label={tx('Typ')} description={tx('Welche Art von Veranstaltung ist es?')}>
        <div className="space-y-4">
          <Bound form={flow.forms.veranstaltungen} name="typ" />
          <StepNav onNext={() => flow.validateStep(1)} nextStepLabel={tx('Details')} />
        </div>
      </WizardStep>
      <WizardStep
        label={tx('Details')}
        description={tx('Alle Angaben hier sind freiwillig — Name und Nummer vergibt das System.')}
        needs={['typ']}
      >
        <div className="space-y-4">
          <Bound form={flow.forms.veranstaltungen} name="datum" />
          <Bound form={flow.forms.veranstaltungen} name="thema" />
          <Bound form={flow.forms.veranstaltungen} name="ort" />
          <Bound form={flow.forms.veranstaltungen} name="weitere_informationen" rows={3} />
          <StepNav onBack={() => setStep(1)} onNext={() => flow.validateStep(2)} nextStepLabel={tx('Prüfen')} />
        </div>
      </WizardStep>
      <WizardStep label={tx('Prüfen')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            whatHappensNext={tx('Name und Nummer der Veranstaltung werden automatisch vergeben.')}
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
          whatHappensNext={tx('Jetzt kannst du Interaktionen zu dieser Veranstaltung anlegen.')}
        />
      )}
    </IntentWizardShell>
  );
}
