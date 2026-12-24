/**
 * Handing someone their own data as a file: everything GymGO holds about
 * them, or their training log or body log as a spreadsheet. In a browser it downloads;
 * on a phone it's written as a file and handed to the share sheet, so it
 * can go to Files, Mail, Drive or a spreadsheet app.
 */

import { visitCalendar, type Visit } from './visits';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform, Share } from 'react-native';
import { api } from './api';
import { logToCsv } from './insights';
import type { TrainingSession, WeightUnit } from './training';
import { bodyToCsv, type LengthUnit, type MeasureDay } from './bodyMeasures';

/** What an iPhone calls each kind of file. */
const UTI: Record<string, string> = { 'text/csv': 'public.comma-separated-values-text', 'text/calendar': 'com.apple.ical.ics' };

async function handOver(name: string, text: string, type: string): Promise<void> {
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  // A real file where the phone can share one (to Files, Mail, Drive, Numbers); the text itself where it can't.
  try {
    if (await Sharing.isAvailableAsync()) {
      const file = new File(Paths.cache, name);
      if (file.exists) file.delete();
      file.create();
      await file.write(text);
      await Sharing.shareAsync(file.uri, { mimeType: type, dialogTitle: name, UTI: UTI[type] ?? 'public.json' });
      return;
    }
  } catch {
    // Fall back to sharing the text.
  }
  await Share.share({ title: name, message: text });
}

const today = () => new Date().toISOString().slice(0, 10);

/** Everything GymGO holds about you, as a file; returns the file's name. */
export async function downloadMyData(token: string): Promise<string> {
  const data = await api.exportMyData(token);
  const name = `gymgo-my-data-${today()}.json`;
  await handOver(name, JSON.stringify(data, null, 2), 'application/json');
  return name;
}

/** A planned visit for your calendar (lib/visits.ts): opened by it on a phone, a file to open in a browser. */
export async function downloadVisit(visit: Visit): Promise<void> {
  await handOver('gymgo-visit.ics', visitCalendar(visit), 'text/calendar');
}

/** Your training log, a row a set, for a spreadsheet. */
export async function downloadTrainingCsv(sessions: TrainingSession[]): Promise<void> {
  await handOver(`gymgo-training-${today()}.csv`, logToCsv(sessions), 'text/csv');
}

/** Your weigh-ins and body measurements, a row a day, for a spreadsheet. */
export async function downloadBodyCsv(weighIns: ReadonlyArray<{ date: string; kg: number }>, days: readonly MeasureDay[], unit: WeightUnit, length: LengthUnit): Promise<void> {
  await handOver(`gymgo-body-${today()}.csv`, bodyToCsv(weighIns, days, unit, length), 'text/csv');
}
