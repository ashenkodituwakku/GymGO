/**
 * Superset with…: the other exercises, to do back to back with one. The one
 * picked moves to sit beside it (at the end of its group, if it's in one
 * already). From an exercise's ⋯ menu in a workout and in the builder.
 */

import { groupName, groupOf, supersetCandidates, type Groupable } from '@/lib/supersets';
import { exerciseName } from '@/lib/workout';
import { ChoiceSheet } from './ChoiceSheet';

export function PairSheet({
  items,
  index,
  onPick,
  onClose,
}: {
  items: ReadonlyArray<Groupable & { exerciseId: string }>;
  index: number;
  onPick: (other: number) => void;
  onClose: () => void;
}) {
  const group = groupOf(items, index);
  const name = exerciseName(items[index]!.exerciseId);
  return (
    <ChoiceSheet
      title={group ? `Add to ${groupName(group)}` : `Superset with ${name}`}
      message={group ? 'The one you pick moves to the end of it. Rest comes once each has had its set.' : 'The one you pick moves beside it. Rest comes once both have had their set.'}
      options={supersetCandidates(items, index).map((at) => ({ key: String(at), label: exerciseName(items[at]!.exerciseId) }))}
      onPick={(key) => onPick(Number(key))}
      onClose={onClose}
    />
  );
}
