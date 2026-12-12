import type { Interaktionen, Rueckmeldungen, Zusammenfassungen } from './app';

export type EnrichedInteraktionen = Interaktionen & {
  veranstaltungName: string;
};

export type EnrichedRueckmeldungen = Rueckmeldungen & {
  interaktionName: string;
};

export type EnrichedZusammenfassungen = Zusammenfassungen & {
  interaktionName: string;
};
