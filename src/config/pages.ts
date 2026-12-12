/**
 * pages — the plan's DESIGNED public pages as data: ONE spec per page (`orchestrator/pagespec.py`), generated
 * from plan + structure. Its parts are in the plural (sources with their role, creates, selections,
 * counters, previews, extras); `src/config/entries.ts` and `src/config/lists.ts` are VIEWS of it.
 */
import type { PageSpec } from '@/lib/journey/pageSpec';

/** slug → the page's spec. Empty when the plan has no designed page shape. */
export const PAGES: Record<string, PageSpec> = {
  "rueckmeldung-geben": {
    "slug": "rueckmeldung-geben",
    "shape": "entry",
    "frame": {
      "link": {
        "name": "interaktion",
        "entity": "interaktionen",
        "labelField": "titel"
      }
    },
    "sources": [],
    "creates": [
      {
        "role": "main",
        "entity": "rueckmeldungen",
        "fields": [
          {
            "key": "antwort",
            "required": true
          },
          {
            "key": "anmerkung",
            "required": false
          },
          {
            "key": "bewertung_prio",
            "required": false
          },
          {
            "key": "kuerzel",
            "required": false
          },
          {
            "key": "email",
            "required": false,
            "when": {
              "field": "kuerzel",
              "values": [],
              "op": "filled"
            }
          }
        ],
        "systemFields": [],
        "deviceFields": [],
        "keyField": null,
        "linkRef": {
          "field": "interaktion",
          "preset": true
        },
        "shownRef": null
      }
    ],
    "selections": [],
    "counters": [],
    "previews": [],
    "extras": [],
    "reads": {},
    "choices": []
  }
};
