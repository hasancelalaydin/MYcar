import { vehicleIcon } from '@/lib/knowledge';
import { useStore } from '@/lib/store';

import { Chips } from './ui';

/** Birden fazla araç varsa üstte araç seçici gösterir. */
export function VehicleSwitcher() {
  const { data, activeVehicle, setActiveVehicle } = useStore();
  if (data.vehicles.length < 2) return null;
  return (
    <Chips
      scroll
      value={activeVehicle?.id}
      onChange={setActiveVehicle}
      options={data.vehicles.map((v) => ({ value: v.id, label: `${v.brand} ${v.model}`, icon: vehicleIcon(v), image: v.photoUri }))}
    />
  );
}
