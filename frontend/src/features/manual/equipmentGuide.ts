import { categories, catalog, isWaterTankKind, type Category } from '../design-mode/catalog';
import type { Language } from '../../shared/i18n';

type Text = Record<Language, string>;
type Guide = {
  purpose: Text;
  monitor: Text;
  tags?: readonly string[];
};

const descriptions = {
  tank: {
    purpose: { th: 'เก็บน้ำสำรองก่อนส่งต่อไปยังขั้นตอนถัดไป', en: 'Stores water before it is transferred to the next stage.' },
    monitor: { th: 'ดูระดับน้ำล่าสุดและแนวโน้มจากเซนเซอร์ที่ผูกกับถังใน Dashboard', en: 'Check the latest level and trend from the sensor mapped to this tank.' },
    tags: ['Watertankpercent'],
  },
  tank3q: {
    purpose: { th: 'ถังเก็บน้ำขนาด 3 คิวสำหรับจัดวางในผังระบบ', en: 'A 3 m³ water storage tank available in the system layout.' },
    monitor: { th: 'ตรวจตำแหน่งพอร์ตเข้า–ออกใน Design Mode และตรวจว่าชื่อเซนเซอร์ตรงกับถังที่ติดตั้ง', en: 'Check the inlet and outlet locations in Design Mode and verify the sensor is mapped to the installed tank.' },
  },
  ediTapWater: {
    purpose: { th: 'ถังเก็บน้ำประปาขนาด 3 คิวสำหรับพักน้ำป้อนของระบบ', en: 'A 3 m³ tap-water buffer tank for the system feed.' },
    monitor: { th: 'ดูระดับน้ำเข้าและเปรียบเทียบกับช่วงเวลาใช้น้ำบน Dashboard', en: 'Check the inlet tank level and compare it with water-use periods on the dashboard.' },
    tags: ['EDItappercent'],
  },
  filter: {
    purpose: { th: 'กรองสิ่งปนเปื้อนก่อนที่น้ำจะไหลเข้าสู่ขั้นตอนถัดไป', en: 'Filters contaminants before water moves to the next treatment stage.' },
    monitor: { th: 'ดูแนวโน้มความดันก่อนและหลังชุดกรองจากจุดวัดที่ติดตั้ง', en: 'Review the trends of inlet and outlet pressure where measurement points are installed.' },
    tags: ['pressureSand', 'pressureCarbon', 'pressureResin'],
  },
  ro: {
    purpose: { th: 'ใช้เยื่อกรอง RO ลดสารละลายในน้ำก่อนเข้าสู่ขั้นตอน EDI', en: 'Uses an RO membrane to reduce dissolved substances before the EDI stage.' },
    monitor: { th: 'เปรียบเทียบความดันต่างของชุด RO1 และ RO2 จากจุดวัดของแต่ละชุด', en: 'Compare differential pressure trends at the RO1 and RO2 measurement points.' },
    tags: ['diffpressureRO1', 'diffpressureRO2', 'diff_pressure_1_analog', 'diff_pressure_2_analog'],
  },
  edi: {
    purpose: { th: 'ชุดทำให้น้ำบริสุทธิ์ที่รับน้ำจาก RO และลดไอออนที่เหลืออยู่', en: 'Polishes RO-treated water by removing remaining dissolved ions.' },
    monitor: { th: 'ดูค่าความต้านทานจำเพาะของน้ำผลิต ค่าการนำไฟฟ้า และอัตราการไหลตามจุดวัด', en: 'Review product-water resistivity, conductivity, and flow at their mapped measurement points.' },
    tags: ['edi_resistvity', 'edi_resistivity', 'conductivity', 'flow_rate'],
  },
  pump: {
    purpose: { th: 'ส่งน้ำจากถังหรือจากขั้นตอนหนึ่งไปยังอุปกรณ์ถัดไป', en: 'Moves water from a tank or process stage to the next piece of equipment.' },
    monitor: { th: 'ดูสถานะปั๊มหากมีสัญญาณ และเทียบกับแนวโน้มอัตราการไหล', en: 'Compare available pump status with the flow trend.' },
    tags: ['pump_status', 'flow_rate'],
  },
  valve: {
    purpose: { th: 'เปิด ปิด หรือเปลี่ยนเส้นทางการไหลตามตำแหน่งที่ติดตั้ง', en: 'Opens, closes, or redirects flow in the installed line.' },
    monitor: { th: 'ดูสถานะจากเซนเซอร์หรือระบบควบคุมเมื่อมีการส่งข้อมูลเข้ามา', en: 'Review valve feedback when the plant sends it as telemetry.' },
    tags: ['valve_status'],
  },
  sensor: {
    purpose: { th: 'วัดค่าที่จุดติดตั้งและส่งข้อมูลเพื่อแสดงใน Dashboard ผ่าน MQTT', en: 'Measures at an installed point and supplies readings for the dashboard through MQTT.' },
    monitor: { th: 'ตรวจชื่อฟิลด์ หน่วยวัด และเวลาของข้อมูลล่าสุดในหน้า MQTT', en: 'Check the payload key, unit, and most recent timestamp on the MQTT page.' },
    tags: ['ph', 'conductivity', 'flow_rate'],
  },
  pipe: {
    purpose: { th: 'เชื่อมต่อพอร์ตระหว่างอุปกรณ์เพื่อแสดงเส้นทางน้ำหรือลมในผัง', en: 'Connects equipment ports to represent the water or air route in the layout.' },
    monitor: { th: 'ตรวจว่ารูเข้ากับรูออกตรงกับทิศทางที่ต้องการใน Design Mode', en: 'Check that connections follow the intended inlet and outlet direction in Design Mode.' },
  },
  compressor: {
    purpose: { th: 'ผลิตลมอัดเพื่อจ่ายให้ถังพักลมหรือเครือข่ายลมของโรงงาน', en: 'Produces compressed air for the receiver or plant air network.' },
    monitor: { th: 'ดูแรงดันขาออก อัตราการไหล และกระแสมอเตอร์ หากมีเซนเซอร์ที่ผูกไว้', en: 'Review outlet pressure, air flow, and motor current where the sensors are mapped.' },
    tags: ['discharge_pressure_bar', 'air_flow_m3_min', 'motor_current_a'],
  },
  airTank: {
    purpose: { th: 'เก็บลมอัดสำรองเพื่อรองรับช่วงที่ความต้องการใช้ลมเปลี่ยนแปลง', en: 'Stores compressed air to buffer changes in air demand.' },
    monitor: { th: 'ดูแนวโน้มความดันจากจุดวัดของถังพักลม หากมีการเชื่อมต่อ', en: 'Check the pressure trend of the receiver when its measurement point is connected.' },
  },
  zone: {
    purpose: { th: 'กำหนดขอบเขตพื้นที่และจัดกลุ่มอุปกรณ์ในผังสามมิติ', en: 'Marks an area and groups equipment in the 3D layout.' },
    monitor: { th: 'ตรวจชื่อโซนและตำแหน่งอุปกรณ์ภายในพื้นที่จาก Design Mode', en: 'Check the zone name and the equipment positions in Design Mode.' },
  },
  ediProductTank: {
    purpose: { th: 'เก็บน้ำผลิตหลังผ่าน EDI ก่อนนำไปใช้งาน', en: 'Stores product water from the EDI stage before use.' },
    monitor: { th: 'ดูระดับถังและแนวโน้มปริมาณน้ำสำรองบน Dashboard', en: 'Check the tank level and reserve trend on the dashboard.' },
    tags: ['EDItankpercent', 'tank5_level'],
  },
} satisfies Record<string, Guide>;

type CatalogGuideId = Exclude<keyof typeof catalog, 'custom'>;
export type GuideId = CatalogGuideId | 'ediProductTank';

export function equipmentGuide(system: Category) {
  const ids: readonly GuideId[] = system === 'edi'
    ? [...categories.edi.equipment, 'ediProductTank']
    : categories.air.equipment;
  return ids.map(id => ({
    id,
    name: id === 'ediProductTank' ? { th: 'ถังเก็บน้ำผลิต EDI 5Q', en: 'EDI Product Water Tank 5Q' } : catalog[id],
    imageId: id === 'ediProductTank' ? 'tank' as const : id,
    ...(isWaterTankKind(id) ? {
      purpose: {
        th: `ถังเก็บน้ำสีเบจความจุ ${catalog[id].capacity} คิวสำหรับจัดวางในผังระบบ`,
        en: `A beige ${catalog[id].capacity} m³ water storage tank for the system layout.`,
      },
      monitor: {
        th: 'ใช้พอร์ต IN1 และ IN2 รับน้ำ และพอร์ต OUT1 และ OUT2 ส่งน้ำ ฟิลด์ระดับน้ำขึ้นอยู่กับจุดวัดที่ผูกในแต่ละผัง',
        en: 'Use IN1 and IN2 for supply and OUT1 and OUT2 for discharge. The level field depends on the measurement assigned to the tank.',
      },
    } : descriptions[id]) as Guide,
  }));
}

export const troubleshooting = [
  {
    title: { th: 'ขึ้น Connected แต่ข้อมูลไม่อัปเดต', en: 'Connected but data has stopped updating' },
    detail: { th: 'ตรวจ Last recorded at และเช็กว่าตัวส่งยังทำงาน เมื่อหยุดตัวส่ง หน้า MQTT จะแสดงข้อความที่บันทึกครั้งล่าสุดต่อไป ส่วน Connected บอกสถานะการเชื่อมต่อกับ Broker', en: 'Check Last recorded at and confirm that the publisher is still running. After publishing stops, MQTT displays the last stored message, while Connected describes the broker connection.' },
  },
  {
    title: { th: 'กรอง Topic หรือ Device ID แล้วไม่พบข้อความ', en: 'No matches for the topic or device filter' },
    detail: { th: 'ตรวจชื่อ Topic และ Device ID ให้ตรงกับข้อความที่ส่ง รวมถึงตัวพิมพ์เล็ก–ใหญ่ ลองกด Clear filter แล้วให้ผู้ดูแลตรวจว่า Backend สมัคร Topic นั้นไว้', en: 'Check the exact topic and device ID, including case. Try Clear filter and ask the administrator to verify the backend subscription.' },
  },
  {
    title: { th: 'Dashboard ไม่แสดงข้อมูล', en: 'Dashboard has no readings' },
    detail: { th: 'เปิดหน้า MQTT แล้วตรวจสถานะการเชื่อมต่อและเวลาของข้อมูลล่าสุด จากนั้นเทียบชื่อฟิลด์ใน payload กับฟิลด์ที่ผูกในวิดเจ็ต', en: 'Check the latest timestamp and connection state on the MQTT page. Compare the payload key with the field bound to the widget.' },
  },
  {
    title: { th: 'MQTT มีข้อมูล แต่โมเดล 3D ไม่แสดงค่า', en: 'MQTT has data but 3D readings are missing' },
    detail: { th: 'ตรวจว่า Topic และ Device ID ของข้อมูลตรงกับการตั้งค่าของโมเดล EDI แล้วเทียบชื่อและชนิดข้อมูลใน data กับตารางฟิลด์ ถ้ายังไม่ขึ้น ให้ผู้ดูแลตรวจชื่ออุปกรณ์ในโมเดล 3D และการผูกฟิลด์', en: 'Check that the topic and device ID match the EDI model configuration. Compare the names and types of values in data with the reference table, then verify the 3D object name and field binding with your administrator.' },
  },
  {
    title: { th: 'ระดับน้ำหรือแรงดันค้าง', en: 'A level or pressure reading stops updating' },
    detail: { th: 'ตรวจว่าฟิลด์อื่นใน topic เดียวกันยังเปลี่ยนหรือไม่ ถ้าเป็นเฉพาะจุดวัดเดียว ให้ส่งชื่ออุปกรณ์ ฟิลด์ และเวลาที่พบให้ทีมดูแลระบบ', en: 'Compare the timestamp and readings of other fields on the same topic. If one measurement is affected, share the device, field, and timestamp with the plant support team.' },
  },
  {
    title: { th: 'แจ้งเหตุอุปกรณ์ผิดปกติ', en: 'An equipment alarm needs investigation' },
    detail: { th: 'บันทึกชื่ออุปกรณ์ สถานะ เวลา และภาพหน้าจอ แล้วแจ้งผู้รับผิดชอบพร้อมอ้างอิงขั้นตอนที่โรงงานอนุมัติ', en: 'Record the equipment, status, timestamp, and screenshot. Notify the responsible operator and follow the plant-approved procedure.' },
  },
] as const;
