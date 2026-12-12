import { useEffect, useRef, type ReactNode } from 'react';
import { IconArrowLeft, IconLoader2, IconMessageCircle } from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { tx } from '@/i18n';
import { fieldText } from '@/lib/journey';
import { useRueckmeldungGebenPage } from '@/lib/journey/pages/RueckmeldungGeben';
import { Bound } from '@/components/blocks/Bound';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { StepNav } from '@/components/blocks/StepNav';
import { SuccessCard } from '@/components/blocks/SuccessStep';
import { PublicShell } from '@/components/PublicShell';
import { CustomSlot } from '@/components/public/CustomSlot';

export default function RueckmeldungGebenView() {
  const page = useRueckmeldungGebenPage();
  const e = page.entry;
  const thanksRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (page.state === 'sent') thanksRef.current?.focus?.();
  }, [page.state]);

  if (page.state === 'loading') return <PublicShell loading />;
  if (page.state === 'unavailable') {
    return (
      <PublicShell>
        <div className="flex flex-col items-start gap-3" role="alert">
          <p className="text-sm">{tx('Die Seite konnte gerade nicht geladen werden.')}</p>
          <Button type="button" variant="outline" className="min-h-11" onClick={page.retry}>{tx('Erneut versuchen')}</Button>
        </div>
      </PublicShell>
    );
  }
  if (page.state === 'missing-link') {
    return (
      <PublicShell>
        <p className="text-sm" role="alert" data-public-link-invalid="">
          {page.base.linkedId
            ? tx('Dieser Link ist nicht mehr gültig. Bitte den aktuellen Link oder QR-Code verwenden.')
            : tx('Dieser Link ist unvollständig. Bitte öffne den Link, den du bekommen hast.')}
        </p>
      </PublicShell>
    );
  }

  const lead = page.lead || tx('Schreib auf, was dir zur Frage einfällt – ein paar Sätze genügen.');
  const W = e.wizard;
  const question = e.subject ? fieldText(e.subject, 'titel') : '';

  const labels: Record<string, string> = {
    antwort: tx('Deine Antwort'),
    anmerkung: tx('Anmerkung'),
    bewertung_prio: tx('Bewertung / Priorität'),
    kuerzel: tx('Dein Kürzel'),
    email: tx('E-Mail (freiwillig)'),
  };
  const placeholders: Record<string, string> = {
    antwort: tx('Was möchtest du uns sagen?'),
    anmerkung: tx('Noch etwas dazu? (optional)'),
    bewertung_prio: tx('Zahl, z. B. 1 bis 5'),
    kuerzel: tx('Selbst gewählt, z. B. Initialen'),
    email: tx('Nur, wenn wir deine Rückmeldungen zuordnen dürfen'),
  };

  const fieldGrid = (keys: string[]): ReactNode => (
    <div className="grid gap-4">
      {keys.filter(k => e.fields.includes(k)).map(k => {
        const fb = e.fieldBlock(k);
        const drawn = (
          <Bound key={k} form={e.form} name={k} label={labels[k]} placeholder={placeholders[k]} rows={k === 'antwort' ? 5 : 3} />
        );
        return fb ? <CustomSlot key={k} slot={`rueckmeldung-geben/${fb.id}`} contract={fb} fallback={drawn} /> : drawn;
      })}
    </div>
  );

  let body: ReactNode;
  if (page.state === 'empty') {
    body = (
      <div className="flex flex-col items-start gap-3" data-entry-state="empty">
        <p className="text-sm text-muted-foreground">{tx('Gerade gibt es hier keine Frage, auf die du antworten kannst. Schau später noch einmal vorbei.')}</p>
        <Button type="button" variant="outline" className="min-h-11" onClick={page.retry}>{tx('Neu laden')}</Button>
      </div>
    );
  } else if (page.state === 'sent') {
    body = (
      <SuccessCard focusRef={thanksRef} tabIndex={-1} className="outline-none" role="status"
        heading={tx('Danke für deine Rückmeldung!')}
        rows={e.sent.map(row => ({ key: row.key, label: row.label, value: row.value }))} rowsProps={{ 'data-entry-sent': '' }}
        actions={(
          <Button type="button" variant="outline" className="min-h-11" onClick={e.another} data-journey-again="">
            {tx('Weitere Rückmeldung geben')}
          </Button>
        )} />
    );
  } else {
    const sendState = e.submit.error ? (
      <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{e.submit.error.message}</p>
    ) : e.blocked ? (
      <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive" data-entry-blocked="">{e.blocked}</p>
    ) : null;
    const sendButton = (
      <Button type="submit" disabled={e.submit.submitting} className="min-h-11 w-full sm:w-auto" data-journey-confirm="">
        {e.submit.submitting ? <IconLoader2 size={16} stroke={1.5} className="mr-2 animate-spin" aria-hidden="true" /> : null}
        {e.submit.submitting ? tx('Wird gesendet …') : tx('Rückmeldung senden')}
      </Button>
    );
    body = W ? (
      <div className="flex flex-col gap-6">
        {question ? (
          <div className="flex items-start gap-3 rounded-2xl bg-muted/50 p-4 sm:p-5" data-entry-subject={e.subject?.id}>
            <IconMessageCircle size={22} stroke={1.5} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
            <p className="min-w-0 text-lg font-semibold leading-snug">{question}</p>
          </div>
        ) : null}
        <p className="text-base font-medium">{tx('Deine Rückmeldung')}</p>
        <IntentWizardShell currentStep={W.step} onStepChange={W.go} forms={[e.form]} draftKey={W.draftKey} back={false} surface="plain">
          {W.steps.map((keys, i) => {
            const n = i + 1;
            const last = n === W.steps.length && !W.review;
            return (
              <WizardStep key={`step-${n}`} label={page.stepTitles[i] || tx('Deine Angaben')}>
                <form
                  onSubmit={ev => {
                    if (last) { void e.send(ev); return; }
                    ev.preventDefault();
                    ev.currentTarget.querySelector<HTMLButtonElement>('[data-journey-next]')?.click();
                  }}
                  noValidate
                  className="flex flex-col gap-4"
                  data-entry-state="form"
                  data-entry-step={n}
                >
                  {fieldGrid(keys)}
                  {last ? (
                    <>
                      {sendState}
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                        <Button type="button" variant="ghost" className="min-h-11 gap-1.5" onClick={() => W.go(n - 1)} data-journey-back="">
                          <IconArrowLeft size={16} aria-hidden="true" />{tx('Zurück')}
                        </Button>
                        {sendButton}
                      </div>
                    </>
                  ) : (
                    <StepNav onNext={W.check} nextStepLabel={page.stepTitles[i + 1] || undefined} />
                  )}
                </form>
              </WizardStep>
            );
          })}
        </IntentWizardShell>
      </div>
    ) : null;
  }

  return (
    <PublicShell title={page.heading} description={lead} facts={page.facts}>
      {body}
    </PublicShell>
  );
}
