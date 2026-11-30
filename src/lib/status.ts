import { baseDict } from '../i18n/dictionary';

/** How a project's status reads at a glance:
 *  live      in the field (deployed, operational, a version working)
 *  progress  actively being developed
 *  done      finished — delivered, completed */
export type Tone = 'live' | 'progress' | 'done';

/** Decided from the ENGLISH record, so it holds in every language. */
export function statusTone(slug: string): Tone {
  const status = baseDict.projects.find((p) => p.slug === slug)?.status ?? '';
  if (/developing actively/i.test(status)) return 'progress';
  if (/deployed|operational|working/i.test(status)) return 'live';
  return 'done';
}
