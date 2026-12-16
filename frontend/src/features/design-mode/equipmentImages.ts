import type { EquipmentKind } from './catalog';
import airTank from './equipment-images/airTank.png';
import compressor from './equipment-images/compressor.png';
import ediTapWater from './equipment-images/ediTapWater.png';
import edi from './equipment-images/edi.png';
import filter from './equipment-images/filter.png';
import pipe from './equipment-images/pipe.png';
import pump from './equipment-images/pump.png';
import ro from './equipment-images/ro.png';
import sensor from './equipment-images/sensor.png';
import tank from './equipment-images/tank.png';
import waterTankBeige from './equipment-images/waterTankBeige.png';
import valve from './equipment-images/valve.png';
import zone from './equipment-images/zone.png';

export const equipmentImages = {
  airTank,
  compressor,
  edi,
  filter,
  pipe,
  pump,
  ro,
  sensor,
  tank,
  tank3q: tank,
  waterTank1q: waterTankBeige,
  waterTank2q: waterTankBeige,
  waterTank3q: waterTankBeige,
  waterTank4q: waterTankBeige,
  waterTank5q: waterTankBeige,
  waterTank6q: waterTankBeige,
  ediTapWater,
  valve,
  zone,
} satisfies Record<Exclude<EquipmentKind, 'custom'>, string>;
