/** Your lift goals (lib/goals.ts), kept on this device. */

import { deviceStore } from './deviceStore';
import { cleanGoals, type LiftGoal } from './goals';

export const goalStore = deviceStore<LiftGoal[]>('gymgo.goals.v1', cleanGoals, []);

export function addGoal(goal: Pick<LiftGoal, 'exerciseId' | 'kg' | 'reps'>): LiftGoal {
  const made: LiftGoal = { ...goal, id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, made: new Date().toISOString() };
  goalStore.update((goals) => cleanGoals([made, ...goals]));
  return made;
}
export const removeGoal = (id: string) => goalStore.update((goals) => goals.filter((goal) => goal.id !== id));
