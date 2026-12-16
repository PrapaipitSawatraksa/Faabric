export type Language = 'th' | 'en';

const messages = {
  th: {
    checkingAccount: 'กำลังตรวจสอบบัญชี...', systemName: 'ระบบน้ำ EDI',
    storyTitleOne: 'น้ำไหลทุกจังหวะ', storyTitleTwo: 'เห็นภาพ EDI ชัดขึ้น',
    storyDescription: 'พื้นที่ทำงานดิจิทัลสำหรับติดตามข้อมูล EDI ดูแบบจำลอง 3 มิติ และวางแผนการทำงานในที่เดียว',
    storyFooter: 'INDUSTRIAL WATER INTELLIGENCE',
    signInTitle: 'เข้าสู่ระบบ', signInDescription: 'ลงชื่อเข้าใช้บัญชี Faabric ของคุณ',
    username: 'ชื่อผู้ใช้', usernamePlaceholder: 'กรอกชื่อผู้ใช้',
    password: 'รหัสผ่าน', passwordPlaceholder: 'กรอกรหัสผ่าน',
    showPassword: 'แสดงรหัสผ่าน', hidePassword: 'ซ่อนรหัสผ่าน',
    submitting: 'กำลังตรวจสอบบัญชี...', signIn: 'เข้าสู่ระบบ',
    loginError: 'เข้าสู่ระบบไม่สำเร็จ กรุณาลองอีกครั้ง',
    accountAccessNote: 'ระบบจะเปิดหน้า Admin หรือ User ตามสิทธิ์บัญชีของคุณ',
    accountManagement: 'บัญชีผู้ใช้จัดการโดยผู้ดูแลระบบ',
    dashboard: 'Dashboard', twin: '3D Twin', users: 'จัดการผู้ใช้', simulation: 'Simulation', design: 'Design Mode', manual: 'คู่มือระบบ', mqtt: 'MQTT',
    signOut: 'ออกจากระบบ', roleAdmin: 'Admin', roleUser: 'User', adminOnly: 'ส่วนนี้สำหรับ Admin',
    fieldPh: 'pH', fieldConductivity: 'ค่าการนำไฟฟ้า', fieldFlowRate: 'อัตราการไหล', fieldResistivity: 'ความต้านทานจำเพาะ EDI',
    ediDataStatus: 'สถานะข้อมูล EDI', waitingBackend: 'รอการเชื่อมต่อ Backend',
    device: 'อุปกรณ์', updated: 'อัปเดต', noSensorData: 'ยังไม่มีข้อมูลจากเซนเซอร์',
    waitingMqtt: 'รอข้อมูล MQTT → Backend → PostgreSQL',
    simulationTitle: 'What-if Simulation', simulationDescription: 'พื้นที่ทดลองสถานการณ์ ไม่ส่งคำสั่งไปยังเครื่องจักรจริง',
    simulatedFlow: 'อัตราการไหลจำลอง', simulatedVoltage: 'แรงดัน EDI จำลอง', simulatedConductivity: 'ค่าการนำไฟฟ้าจำลอง',
    designTitle: 'Design Mode', designDescription: 'พื้นที่วางแผนผังอุปกรณ์ EDI (บันทึกในเบราว์เซอร์ชั่วคราว)',
    addEquipment: 'เพิ่มอุปกรณ์ EDI', clearDraft: 'ล้างแบบร่าง', addToStart: 'เพิ่มอุปกรณ์เพื่อเริ่มออกแบบ',
    reportTitle: 'Report', telemetryLoaded: 'รายการ telemetry ที่โหลด', accumulated: 'ข้อมูลสะสม', devices: 'อุปกรณ์',
    latestUpdate: 'อัปเดตล่าสุด', reportPlaceholder: 'โครงเริ่มต้นสำหรับตัวกรองช่วงเวลาและส่งออก CSV/PDF',
    languageThai: 'ไทย', languageEnglish: 'อังกฤษ', languageToggleLabel: 'เปลี่ยนภาษา',
    themeDark: 'มืด', themeLight: 'สว่าง', switchToDark: 'เปลี่ยนเป็นโหมดมืด', switchToLight: 'เปลี่ยนเป็นโหมดสว่าง'
  },
  en: {
    checkingAccount: 'Checking account...', systemName: 'EDI WATER SYSTEM',
    storyTitleOne: 'See every flow', storyTitleTwo: 'inside your EDI system',
    storyDescription: 'A digital workspace to monitor EDI data, explore the 3D model, and plan operations in one place.',
    storyFooter: 'INDUSTRIAL WATER INTELLIGENCE',
    signInTitle: 'Sign in', signInDescription: 'Sign in to your Faabric account',
    username: 'Username', usernamePlaceholder: 'Enter your username',
    password: 'Password', passwordPlaceholder: 'Enter your password',
    showPassword: 'Show password', hidePassword: 'Hide password',
    submitting: 'Checking account...', signIn: 'Sign in',
    loginError: 'Sign in failed. Please try again.',
    accountAccessNote: 'Your account role opens the Admin or User workspace',
    accountManagement: 'User accounts are managed by an administrator',
    dashboard: 'Dashboard', twin: '3D Twin', users: 'User Management', simulation: 'Simulation', design: 'Design Mode', manual: 'System Manual', mqtt: 'MQTT',
    signOut: 'Sign out', roleAdmin: 'Admin', roleUser: 'User', adminOnly: 'This section is for Admins',
    fieldPh: 'pH', fieldConductivity: 'Conductivity', fieldFlowRate: 'Flow rate', fieldResistivity: 'EDI resistivity',
    ediDataStatus: 'EDI Data Status', waitingBackend: 'Waiting for backend connection',
    device: 'Device', updated: 'Updated', noSensorData: 'No sensor data yet',
    waitingMqtt: 'Waiting for MQTT → Backend → PostgreSQL data',
    simulationTitle: 'What-if Simulation', simulationDescription: 'Explore scenarios without sending commands to real equipment.',
    simulatedFlow: 'Simulated flow rate', simulatedVoltage: 'Simulated EDI voltage', simulatedConductivity: 'Simulated conductivity',
    designTitle: 'Design Mode', designDescription: 'Plan the EDI equipment layout (saved temporarily in this browser).',
    addEquipment: 'Add EDI equipment', clearDraft: 'Clear draft', addToStart: 'Add equipment to start designing',
    reportTitle: 'Report', telemetryLoaded: 'Telemetry records loaded', accumulated: 'Stored data', devices: 'devices',
    latestUpdate: 'Latest update', reportPlaceholder: 'Starter area for date filters and CSV/PDF export',
    languageThai: 'Thai', languageEnglish: 'English', languageToggleLabel: 'Change language',
    themeDark: 'Dark', themeLight: 'Light', switchToDark: 'Switch to dark mode', switchToLight: 'Switch to light mode'
  }
} as const;

export type MessageKey = keyof typeof messages.th;

export function t(language: Language, key: MessageKey): string {
  return messages[language][key];
}
