import type { Language } from '../../shared/i18n';

type Text = Record<Language, string>;
export type ManualDestination = 'dashboard' | 'twin' | 'mqtt' | 'design' | 'simulation';
type ManualArticle = {
  id: string;
  title: Text;
  intro: Text;
  steps: Text[];
  destination?: ManualDestination;
  example?: string;
};

const text = ([th, en]: [string, string]): Text => ({ th, en });
type Translation = Parameters<typeof text>[0];

function article(id: string, title: Translation, intro: Translation, steps: Translation[],
  destination?: ManualDestination, example?: string): ManualArticle {
  return { id, title: text(title), intro: text(intro), steps: steps.map(text), destination, example };
}

export const manualChapters = [
  {
    id: 'start',
    title: text(['เริ่มต้นใช้งาน', 'Getting Started']),
    articles: [
      article('overview', ['รู้จัก FAABRIC', 'About FAABRIC'],
        ['FAABRIC Digital Twin ใช้ติดตามข้อมูลจากอุปกรณ์โรงงาน โดยนำข้อความ MQTT มาแสดงบน Dashboard และโมเดล 3D ตามฟิลด์ที่ผูกไว้', 'FAABRIC Digital Twin displays plant telemetry from MQTT on dashboards and mapped 3D equipment.'], [
          ['เปิด Dashboard เพื่อดูค่าล่าสุดและแนวโน้ม เช่น pH, Conductivity และ Flow Rate', 'Open Dashboard for current readings and trends such as pH, conductivity, and flow rate.'],
          ['เปิด Digital Twin 3D เพื่อดูว่าแต่ละค่ามาจากจุดไหนในโมเดล EDI', 'Open Digital Twin 3D to see where each reading belongs in the EDI model.'],
          ['เปิด MQTT เพื่อดูข้อความต้นทางและเวลาที่ระบบบันทึกล่าสุด', 'Open MQTT to inspect the source message and its last recorded time.'],
        ], 'dashboard'),
      article('access', ['สมัครสมาชิก เข้าสู่ระบบ และสิทธิ์', 'Registration, sign-in and roles'],
        ['เลือกสมัครด้วยชื่อผู้ใช้และรหัสผ่าน หรือสมัครด้วย Google หากเปิดใช้งานไว้ บัญชีใหม่ต้องรออนุมัติ', 'Register with a username and password, or use Google when enabled. New accounts require approval.'], [
          ['กรอกชื่อผู้ใช้และเลือกตำแหน่งก่อนกดสมัครด้วย Google เมื่ออนุมัติแล้ว ให้ใช้บัญชี Google เดิมเข้าเว็บ', 'Enter a username and choose a position before signing up with Google. Once approved, sign in with the same Google account.'],
          ['หากระบบแจ้งให้สมัครด้วย Google ก่อน ให้ตรวจว่าตอนสมัครใช้ปุ่ม Google และเลือกบัญชีเดียวกัน บัญชีรหัสผ่านเดิมยังเข้าได้ด้วยรหัสผ่าน', 'If prompted to register with Google first, confirm that you signed up using the Google button and selected the same account. Password accounts still use their password.'],
          ['เมนูที่เห็นขึ้นอยู่กับสิทธิ์ที่ได้รับ หากเข้า Design Mode หรือ Simulation ไม่ได้ ให้ตรวจสอบสิทธิ์กับผู้ดูแล', 'Available menus depend on your approved role. Ask an administrator about access to Design Mode or Simulation.'],
        ]),
      article('manage-accounts', ['อนุมัติและจัดการบัญชี', 'Approve and manage accounts'],
        ['ใช้หน้าจัดการผู้ใช้เพื่อดูคำขอ สิทธิ์ และเวลาใช้งานล่าสุด', 'Use User Management to review requests, permissions, and last-seen timestamps.'], [
          ['ผู้ดูแลโรงงานอนุมัติและจัดการบัญชีฝ่ายผลิต วิศวกรรมและซ่อมบำรุง และ QC ได้ ส่วน FAABRIC Admin จัดการบัญชีผู้ดูแลโรงงานได้ด้วย', 'Plant administrators manage production, engineering and maintenance, and QC accounts. FAABRIC Admin can also manage plant administrators.'],
          ['กดบันทึกตำแหน่งเพื่อใช้สิทธิ์ใหม่ หรือเลือกปิดบัญชีเพื่อระงับการเข้าเว็บ การลบถาวรต้องยืนยันและระบบจะตรวจโปรเจกต์ที่ผูกอยู่', 'Save role changes explicitly. Deactivate an account to suspend access. Permanent deletion requires confirmation and checks for owned projects.'],
        ]),
    ],
  },
  {
    id: 'dashboard',
    title: text(['แดชบอร์ด', 'Dashboard']),
    articles: [
      article('read-dashboard', ['ดูค่าล่าสุดและกราฟย้อนหลัง', 'Read live data and trends'],
        ['เลือกแดชบอร์ดของระบบที่ต้องการ แล้วเปิดการ์ดเพื่อดูค่าที่ผูกไว้', 'Choose a dashboard for your system and read the values shown by its widgets.'], [
          ['เปิด Workspace Home แล้วค้นหาชื่อแดชบอร์ดหรือกรองด้วยชื่อระบบ', 'Open Workspace Home and search by dashboard name or filter by system.'],
          ['เลือก Live เพื่อดูข้อมูลล่าสุด หรือเลือก 1H, 24H หรือ 7D เพื่อดูย้อนหลังตามช่วงเวลา', 'Choose Live for recent data or select 1H, 24H, or 7D to review history.'],
          ['ดูหน่วยและชื่อฟิลด์ประกอบตัวเลขก่อนเปรียบเทียบค่าจากคนละอุปกรณ์', 'Check units and field names before comparing readings across equipment.'],
        ], 'dashboard'),
      article('edit-dashboard', ['สร้างแดชบอร์ดและจัด Widget', 'Build a dashboard and arrange widgets'],
        ['เพิ่ม Widget เพื่อจัดหน้าติดตามข้อมูลให้เหมาะกับงานของคุณ', 'Add widgets to organize the readings you need for your work.'], [
          ['เลือก New Dashboard หรือเปิดแดชบอร์ดเดิม จากนั้นกด Edit Mode', 'Choose New Dashboard or open an existing one, then select Edit Mode.'],
          ['กด Add Widget เลือกฟิลด์จาก MQTT แล้วกด + ข้าง Widget ที่ต้องการ', 'Open Add Widget, choose an MQTT field, and click + next to the widget type.'],
          ['ลาก Widget ไปยังตำแหน่งที่ต้องการ ใช้ตัวจับปรับขนาด แล้วกด Save', 'Drag the widget into place, use its resize handle, then select Save.'],
        ], 'dashboard'),
    ],
  },
  {
    id: 'twin',
    title: text(['โมเดลโรงงาน 3D', 'Digital Twin 3D']),
    articles: [
      article('read-twin', ['ดูโมเดลและค่าบนอุปกรณ์', 'View models and equipment readings'],
        ['ดูตำแหน่งจุดวัดและค่าที่จับคู่กับอุปกรณ์บนโมเดล EDI', 'See measurement points and their mapped values on the EDI model.'], [
          ['เปิด Digital Twin แล้วเลือกพื้นที่หรือมุมมองที่ต้องการ ลากเพื่อหมุนและเลื่อนเพื่อซูม', 'Open Digital Twin, choose a view, drag to orbit, and scroll to zoom.'],
          ['เลือกป้ายหรืออุปกรณ์ที่มีข้อมูลเพื่อดูค่าของจุดนั้น เช่น ระดับถังหรือความดันต่างของ RO', 'Select a label or equipment with a binding to inspect the reading, such as tank level or RO differential pressure.'],
          ['เมื่อเห็นแอนิเมชันการไหล ให้ดูค่า Flow Rate และเวลาข้อมูลล่าสุดประกอบ', 'When flow is animated, check the Flow Rate value and the latest timestamp alongside it.'],
        ], 'twin'),
    ],
  },
  {
    id: 'design',
    title: text(['ออกแบบและจำลอง', 'Design & Simulation']),
    articles: [
      article('layout', ['จัดอุปกรณ์และพอร์ต', 'Arrange equipment and ports'],
        ['ใช้ Design Mode จัดผังอุปกรณ์และเส้นทางการไหลที่ต้องการแสดง', 'Use Design Mode to arrange equipment and represent flow paths.'], [
          ['กดหัวข้อระบบในแถบซ้ายเพื่อกางหรือพับหมวดย่อย ค้นหาแล้วคลิกหรือลากอุปกรณ์ไปวางในฉาก', 'Expand or collapse a system in the left sidebar. Search, then click or drag equipment into the scene.'],
          ['ลากแถบใต้ฉากขึ้นหรือลงเพื่อปรับความสูง ดับเบิลคลิกเพื่อคืนค่าเริ่มต้น', 'Drag the handle below the scene to resize it. Double-click to restore its default height.'],
          ['เลือกอุปกรณ์แล้วกด S จากนั้นขยับเมาส์ กด Enter เพื่อยืนยันหรือ Esc เพื่อยกเลิก ใช้ Ctrl+Z หรือ ⌘Z เพื่อย้อนแก้ไข', 'Select equipment and press S, then move the mouse. Press Enter to confirm or Esc to cancel. Use Ctrl+Z or ⌘Z to undo.'],
          ['เลือกเส้นท่อแล้วปรับขนาดจากตัวเลื่อนในแถบเครื่องมือด้านบน', 'Select a pipe and use the size slider in the top toolbar.'],
          ['ตรวจพอร์ตเข้าและออกของอุปกรณ์ก่อนลากเส้นเชื่อม แล้วบันทึกผัง', 'Check inlet and outlet ports before connecting equipment, then save the layout.'],
        ], 'design'),
      article('simulate', ['ทดลองน้ำสำรองและคุณภาพน้ำ', 'Simulate water reserve and quality'],
        ['ผู้ดูแลระบบใช้ Simulation ทดลองกรณีสมมติสำหรับน้ำสำรองและคุณภาพน้ำ EDI', 'Administrators can use Simulation to explore water reserve and EDI quality scenarios.'], [
          ['เลือกผังและโหมด Water Balance หรือ EDI Water Quality', 'Select a layout and choose Water Balance or EDI Water Quality.'],
          ['ใน Water Balance เลือกถังสำหรับ What-if และเลือกถังต้นทางในช่องให้น้ำเข้าจาก ระบบใช้ความจุตามรุ่นถังเป็นค่าเริ่มต้น เช่น 1Q = 1 m³ และ 2Q = 2 m³', 'In Water Balance, select a What-if tank and choose an upstream tank under Supply from. Default capacity follows the tank model, e.g. 1Q = 1 m³ and 2Q = 2 m³.'],
          ['ต่อท่อจาก OUT ไป IN ตามทิศการไหล แล้วคลิกวาล์วแต่ละตัวในฉาก 3D เพื่อเปิดหรือปิด เวลาและปริมาณน้ำที่สะสมจะต่อจากเดิม', 'Connect pipes from OUT to IN. Click individual valves in the 3D scene to toggle them while elapsed time and accumulated water are preserved.'],
          ['ดูเปอร์เซ็นต์และปริมาณน้ำในป้ายบนถัง แล้วตั้งกรณีฐานเพื่อเทียบผลเมื่อเปลี่ยนค่าจำลอง', 'Read the fill percentage and volume on each tank label. Set a baseline to compare calculated outcomes after changing inputs.'],
        ], 'simulation'),
    ],
  },
  {
    id: 'mqtt',
    title: text(['ข้อมูล MQTT', 'MQTT']),
    articles: [
      article('mqtt-monitor', ['ตรวจสอบข้อมูลและคัดลอกข้อความ', 'Inspect and copy MQTT messages'],
        ['หน้า MQTT แสดงข้อความล่าสุดที่ Backend บันทึกไว้ แยกตามระบบที่เลือก', 'The MQTT page displays the latest stored message for the selected system.'], [
          ['สลับ EDI Water System หรือ Air Compressor แล้วดูสถานะ Broker และ Last recorded at', 'Switch between EDI Water System and Air Compressor, then check broker status and Last recorded at.'],
          ['กดไอคอนดินสอเพื่อกรอง Topic หรือ Device ID แล้วกด Save ใช้ Clear filter เพื่อคืนค่าเริ่มต้น', 'Select the pencil icon to set a Topic or Device ID filter. Use Save to apply it or Clear filter to restore the default.'],
          ['กด Copy message เพื่อคัดลอก JSON ทั้งข้อความ', 'Select Copy message to copy the complete JSON payload.'],
        ], 'mqtt'),
      article('mqtt-payload', ['อ่านโครงสร้างข้อความ JSON', 'Read the JSON payload'],
        ['ในข้อความตัวอย่าง device_id คือรหัสอุปกรณ์, ts คือเวลาจากตัวส่งในรูป Unix timestamp, site คือชื่อระบบ และ data คือค่าที่วัด', 'In this example, device_id identifies the device, ts is the sender’s Unix timestamp, site names the system, and data holds the readings.'], [
          ['ดู Topic ในการ์ดด้านบนแยกจากฟิลด์ใน JSON แล้วเทียบค่าภายใน data กับชื่อฟิลด์ที่ผูกไว้บน Dashboard', 'Read the topic from its own card, then compare the keys inside data with the widget bindings.'],
        ], 'mqtt', JSON.stringify({ device_id: 'EDI-TEST-01', ts: 1782097793, site: 'DEI System', data: { ph: 6.7, conductivity: 4.2, flow_rate: 2.12 } }, null, 2)),
      article('mqtt-setup', ['ตั้งค่า Broker และทดสอบข้อมูลจำลอง', 'Configure the broker and test sample data'],
        ['สำหรับผู้ดูแลระบบ ใช้ค่าเชื่อมต่อที่หน้างานกำหนดและเลือก Topic ทดสอบที่แยกจากข้อมูลจริง', 'For administrators. Use the plant’s connection settings and a dedicated test topic.'], [
          ['ตั้ง MQTT_URL และ MQTT_TOPIC ใน backend/.env ถ้ามี Air Compressor ให้ตั้ง MQTT_AIR_TOPIC ตามที่หน้างานใช้ แล้วรีสตาร์ต Backend', 'Set MQTT_URL and MQTT_TOPIC in backend/.env. Set MQTT_AIR_TOPIC for the installed air system, then restart the backend.'],
          ['ถ้าหน้างานใช้ plus/EDI1 ให้ตั้ง MQTT_TOPIC ใน Backend และ VITE_EDI_MQTT_TOPIC ใน Frontend เป็น plus/EDI1 ทั้งคู่ แล้วรีสตาร์ตทั้งสองฝั่ง', 'For sites using plus/EDI1, set both backend MQTT_TOPIC and frontend VITE_EDI_MQTT_TOPIC to plus/EDI1, then restart both processes.'],
          ['ตั้ง SIM_MQTT_TOPIC เป็น dplus/EDI/demo หรือ Topic ย่อย ให้ตรงกับ Subscription ทดสอบ แล้วรันคำสั่งจากโฟลเดอร์ backend', 'Set SIM_MQTT_TOPIC to dplus/EDI/demo or a child topic covered by the test subscription. Run the command from the backend folder.'],
          ['ดูว่า Last recorded at เปลี่ยนในหน้า MQTT จากนั้นกด Ctrl+C เมื่อต้องการหยุดตัวส่ง', 'Check that Last recorded at updates on the MQTT page. Press Ctrl+C to stop the publisher.'],
        ], 'mqtt', 'npm run mqtt:simulate'),
    ],
  },
] as const;

const pressureUnit = import.meta.env.VITE_EDI_RO_DP_UNIT?.trim() || '—';

export const sensorRows = [
  ['pH', 'ph', 'pH'],
  ['Conductivity', 'conductivity', 'µS/cm'],
  ['Flow Rate', 'flow_rate', 'm³/h'],
  ['EDI Resistivity', 'edi_resistvity / edi_resistivity', 'MΩ·cm'],
  ['RO1 ΔP', 'diffpressureRO1 / diff_pressure_1', pressureUnit],
  ['RO2 ΔP', 'diffpressureRO2 / diff_pressure_2', pressureUnit],
  ['EDI Tap Water', 'level_tank_1_percent / EDItappercent / tank1_level', '%'],
  ['Water Tank', 'level_tank_2_percent / Watertankpercent', '%'],
  ['RO1 Buffer', 'level_tank_3_percent / RO1percent / tank3_level', '%'],
  ['RO2 Buffer', 'level_tank_4_percent / RO2percent / tank4_level', '%'],
  ['EDI Tank', 'level_tank_5_percent / EDItankpercent / tank5_level', '%'],
] as const;
