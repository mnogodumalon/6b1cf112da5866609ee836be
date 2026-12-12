// Generated from the plan — the page „rueckmeldung-geben“: its workings are the hook, its look the block list.
import { DesignedPage, type BlockDrawers } from '@/components/public/DesignedPage';
import { DesignedEntry } from '@/components/public/DesignedEntry';
import { PAGE_BLOCKS } from '@/config/designs';
import { useRueckmeldungGebenPage } from '@/lib/journey/pages/RueckmeldungGeben';

// the drawers of the block types this page has — nothing else is loaded with it
const DRAW = { entry: DesignedEntry } as unknown as BlockDrawers;

export default function RueckmeldungGeben() {
  return <DesignedPage slug="rueckmeldung-geben" blocks={PAGE_BLOCKS['rueckmeldung-geben']} page={useRueckmeldungGebenPage()} draw={DRAW} />;
}
