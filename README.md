# DPlus Digital Twin

โครงสร้างโปรเจกต์

DPlus_DigitalTwin/
├── frontend/ (React + TypeScript)
│   └── src/
│       ├── features/
│       │   ├── auth/
│       │   ├── dashboard/
│       │   ├── digital-twin/
│       │   ├── simulation/
│       │   ├── design-mode/
│       │   └── reports/
│       └── shared/
├── backend/ (Node.js API และ MQTT)
│   └── src/
│       ├── auth/
│       ├── mqtt/
│       ├── telemetry/
│       ├── database/
│       └── reports/
├── database/migrations/ (PostgreSQL schema)
├── public/models/ (โมเดล Blender GLB)
└── README.md

Flow: EDI sensors -> MQTT Broker -> Node.js Backend -> PostgreSQL -> Frontend API -> Dashboard / 3D Model / Reports.
Simulation และ Design Mode แยกจากข้อมูล sensor จริง การ Login แยกหน้าใช้งานตาม role Admin/User

เริ่มใช้งาน:
1. ติดตั้ง Node.js LTS, PostgreSQL และ MQTT broker
2. สร้าง PostgreSQL database แล้วรัน database/migrations/001_initial_schema.sql
3. คัดลอก backend/.env.example เป็น backend/.env แล้วตั้งค่าฐานข้อมูล, MQTT, frontend origin และ JWT secret
4. ใน backend: npm install, npm run create-admin, npm run dev
5. ใน frontend: npm install, npm run dev
6. เปิด URL ของ Vite แล้ว Sign in ด้วยบัญชี Admin ที่สร้างไว้

Backend เป็นผู้ subscribe MQTT; browser อ่านข้อมูลผ่าน API ที่ต้อง Login ก่อน ไฟล์ GLB อยู่ที่ public/models และ Vite ถูกตั้งค่าให้อ่าน assets จากโฟลเดอร์นี้

ห้าม commit ไฟล์ .env, รหัสผ่านฐานข้อมูล, MQTT credentials, service account หรือข้อมูลโรงงานจริง ก่อนใช้กับระบบจริงให้ตรวจชื่อ field, threshold และสมการ simulation กับอุปกรณ์ EDI จริง
# Faabric
