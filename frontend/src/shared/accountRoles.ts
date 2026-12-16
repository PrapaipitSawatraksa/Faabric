export const accountRoles = {
  admin: { th: 'FAABRIC Admin', en: 'FAABRIC Admin' },
  plant_admin: { th: 'ผู้ดูแลโรงงาน', en: 'Plant Administrator' },
  user: { th: 'ฝ่ายผลิต (Operator)', en: 'Production Operator' },
  engineering: { th: 'ฝ่ายวิศวกรรมและซ่อมบำรุง', en: 'Engineering & Maintenance' },
  qc: { th: 'ฝ่ายควบคุมคุณภาพ (QC)', en: 'Quality Control (QC)' },
} as const;

export type Role = keyof typeof accountRoles;
export const roleOptions = Object.keys(accountRoles) as Role[];
