# ทดสอบ MQTT ด้วยข้อมูลจำลอง

ใช้ Broker ที่ Backend เชื่อมต่ออยู่ โดยสคริปต์อ่าน `MQTT_URL`, `MQTT_USERNAME` และ `MQTT_PASSWORD` จาก `backend/.env`
ทุก 2 วินาที สคริปต์ส่ง JSON ที่มี 24 ฟิลด์ใน `data` ตามตัวอย่างของ EDI โดยสุ่มค่าตรวจวัด คง `device_address: 52429` และอัปเดต `ts` เป็นเวลา Unix ปัจจุบัน
ใช้รหัสทดสอบ `EDI-TEST-01` เป็นค่าเริ่มต้น และกำหนด `site` เป็น `DEI System` ตามตัวอย่าง
ช่วงค่าสุ่มและชื่อฟิลด์อยู่ใน `backend/scripts/simulate-edi.js`

## เปิดสามหน้าต่าง PowerShell

ถ้า Broker ใช้ร่วมกับผู้อื่น ให้เปลี่ยน `faabric-test` เป็นชื่อทดสอบเฉพาะของคุณ และใช้ชื่อเดียวกันในทั้งสามหน้าต่าง

**หน้าต่าง 1 · Backend**

```powershell
cd C:\DPLUS_DigitalTwin\backend
$env:MQTT_TOPIC = "dplus/EDI/demo/faabric-test"
npm run dev
```

**หน้าต่าง 2 · Frontend**

```powershell
cd C:\DPLUS_DigitalTwin\frontend
$env:VITE_EDI_MQTT_TOPIC = "dplus/EDI/demo/faabric-test"
$env:VITE_EDI_DEVICE_ID = "EDI-TEST-01"
npm run dev
```

**หน้าต่าง 3 · ตัวสุ่มค่า**

```powershell
cd C:\DPLUS_DigitalTwin\backend
$env:SIM_MQTT_TOPIC = "dplus/EDI/demo/faabric-test"
npm run mqtt:simulate
```

เปิดหน้า **MQTT** แล้วดูอุปกรณ์ `EDI-TEST-01` หรือเข้า **3D Twin → EDI Zone** เพื่อดูค่าบนโมเดล
ใน **Dashboard → Add Widget** เลือกฟิลด์จาก topic ทดสอบ เช่น `flow_rate` หรือ `edi_resistivity`

กด `Ctrl+C` ในหน้าต่างตัวสุ่มเพื่อหยุดส่ง
ข้อมูลจำลองที่ Backend รับจะถูกเก็บในฐานข้อมูลที่ตั้งไว้ โดยแยกด้วย topic และรหัสอุปกรณ์ทดสอบ
หากต้องการแยกฐานข้อมูลด้วย ให้ใช้ฐานข้อมูล PostgreSQL สำหรับทดสอบใน `DATABASE_URL` ของ Backend

เมื่อกลับไปใช้ข้อมูลจริง ให้หยุด Backend และ Frontend แล้วเปิด PowerShell ใหม่ก่อนรันทั้งสองอีกครั้ง เพื่อกลับไปใช้ค่าใน `.env` และค่าเริ่มต้น `EDI01`


หากต้องการให้ `device_id` ตรงตัวอย่างเป็น `EDI01` ให้ใช้ฐานข้อมูลทดสอบ และตั้ง
`$env:SIM_MQTT_DEVICE_ID = "EDI01"` ในหน้าต่างตัวสุ่ม กับ
`$env:VITE_EDI_DEVICE_ID = "EDI01"` ในหน้าต่าง Frontend ก่อนเริ่มรัน
