/**
 * widgets/JoinQr.tsx — the plan's public pages as BOUND QR codes and links.
 *
 * @since 2026-11-26 (a QR view asked for its page by an entity the page has no link to and
 *        read „noch nicht veröffentlicht“ over a published page)
 *
 * GENERATED FROM THE PLAN — one component and one hook per public page, already tied to
 * its page. Place it; never name an entity or a slug, never call PublicPageQr or
 * usePublicPageLink yourself for a page listed here:
 *   <RueckmeldungGebenQr recordId={<id of the interaktionen record>} size="34vh" />   → #/public/rueckmeldung-geben?…=<that record>
 * Every component takes the QR's own props (size, showLink, linkClassName …).
 */
import { PublicPageQr, usePublicPageLink, type PublicPageQrProps } from '@/components/widgets/PublicPageQr';

type QrProps = Omit<PublicPageQrProps, 'entity' | 'recordId' | 'page'>;
type ForRecord = QrProps & { recordId: string | null | undefined };

/** „rueckmeldung-geben“ for ONE interaktionen record — Teilnehmer öffnen den Link zu einer Interaktion, sehen deren Titel bzw. Fragestellung und geben ihre Antwort ab. Sie können eine Anmerkung und eine Bewertung bz */
export function RueckmeldungGebenQr({ recordId, ...qr }: ForRecord) {
  return <PublicPageQr entity="interaktionen" recordId={recordId} page="rueckmeldung-geben" {...qr} />;
}
export function useRueckmeldungGebenLink(recordId: string | null | undefined) {
  return usePublicPageLink('interaktionen', recordId, 'rueckmeldung-geben');
}
