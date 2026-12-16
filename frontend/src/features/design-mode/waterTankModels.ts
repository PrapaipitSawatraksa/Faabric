import type { PortOffsets } from './catalog';

// Port mouths measured after applying the stock tank placement offset, in metres.
export const waterTankModels = {
  waterTank1q: {
    th: 'ถังน้ำ 1Q', en: 'Water tank 1Q', color: '#d0bf9f', model: 'Water_Tank_1Q_Beige.glb', capacity: 1,
    ports: {
      in1: [0, 0.2225471, 0.6346851],
      in2: [0, 0.9716081, 0.6346851],
      out1: [0, 0.2225471, -0.6346851],
      out2: [0, 0.9716081, -0.6346851],
    },
  },
  waterTank2q: {
    th: 'ถังน้ำ 2Q', en: 'Water tank 2Q', color: '#d0bf9f', model: 'Water_Tank_2Q_Beige.glb', capacity: 2,
    ports: {
      in1: [0, 0.2803918, 0.7721015],
      in2: [0, 1.2241495, 0.7721015],
      out1: [0, 0.2803918, -0.7721015],
      out2: [0, 1.2241495, -0.7721015],
    },
  },
  waterTank3q: {
    th: 'ถังน้ำ 3Q', en: 'Water tank 3Q', color: '#d0bf9f', model: 'Water_Tank_3Q_Beige.glb', capacity: 3,
    ports: {
      in1: [0, 0.3209685, 0.8684958],
      in2: [0, 1.4013014, 0.8684958],
      out1: [0, 0.3209685, -0.8684958],
      out2: [0, 1.4013014, -0.8684958],
    },
  },
  waterTank4q: {
    th: 'ถังน้ำ 4Q', en: 'Water tank 4Q', color: '#d0bf9f', model: 'Water_Tank_4Q_Beige.glb', capacity: 4,
    ports: {
      in1: [0, 0.3532715, 0.9452353],
      in2: [0, 1.5423317, 0.9452353],
      out1: [0, 0.3532715, -0.9452353],
      out2: [0, 1.5423317, -0.9452353],
    },
  },
  waterTank5q: {
    th: 'ถังน้ำ 5Q', en: 'Water tank 5Q', color: '#d0bf9f', model: 'Water_Tank_5Q_Beige.glb', capacity: 5,
    ports: {
      in1: [0, 0.3805502, 1.0100387],
      in2: [0, 1.6614265, 1.0100387],
      out1: [0, 0.3805502, -1.0100387],
      out2: [0, 1.6614265, -1.0100387],
    },
  },
  waterTank6q: {
    th: 'ถังน้ำ 6Q', en: 'Water tank 6Q', color: '#d0bf9f', model: 'Water_Tank_6Q_Beige.glb', capacity: 6,
    ports: {
      in1: [0, 0.4043949, 1.0666846],
      in2: [0, 1.7655292, 1.0666846],
      out1: [0, 0.4043949, -1.0666846],
      out2: [0, 1.7655292, -1.0666846],
    },
  },
} satisfies Record<string, { th: string; en: string; color: string; model: string; capacity: number; ports: PortOffsets }>;
