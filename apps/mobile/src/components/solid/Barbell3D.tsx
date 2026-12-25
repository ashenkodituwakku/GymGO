/**
 * The loaded bar on Plates. In a browser it's a 3D one you can turn
 * (Barbell3D.web.tsx); the phone apps draw it flat, side on, as they have no
 * WebGL without another native module.
 */

import { BarDiagram } from '@/components/BarDiagram';
import type { WeightUnit } from '@/lib/training';

export function Barbell3D({ plates, unit }: { plates: number[]; unit: WeightUnit }) {
  return <BarDiagram plates={plates} unit={unit} />;
}
