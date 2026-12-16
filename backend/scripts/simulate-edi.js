import 'dotenv/config';
import mqtt from 'mqtt';

const topic = process.env.SIM_MQTT_TOPIC?.trim() || 'dplus/EDI';
const intervalMs = 2000;
if (!/^dplus\/EDI\/demo(?:\/[A-Za-z0-9_-]+)*$/.test(topic)) {
  console.error('SIM_MQTT_TOPIC must be dplus/EDI/demo or a subtopic of it.');
  process.exit(1);
}

function sample(min, max, decimals = 2) {
  return Number((min + Math.random() * (max - min)).toFixed(decimals));
}

function makePacket() {
  return {
    site: 'EDI Simulation',
    device_id: 'EDI-TEST-01',
    ts: Math.floor(Date.now() / 1000),
    simulated: true,
    data: {
      ph: sample(6.5, 7.4),
      ph_analog: sample(5800, 7100, 0),
      conductivity: sample(1.2, 5.3),
      conductivity_analog: sample(5800, 7100, 0),
      conductivity_ro1: sample(2, 5.5),
      conductivity_ro2: sample(1.3, 4),
      flow_rate: sample(1.09, 2.55),
      velocity: sample(0.41, 0.96),
      edi_resistivity: sample(15, 18.2),
      edi_resistvity_analog: sample(6000, 7500, 0),
      EDItappercent: sample(60, 85),
      Watertankpercent: sample(55, 80),
      RO1percent: sample(60, 85),
      RO2percent: sample(60, 85),
      EDItankpercent: sample(65, 90),
      waterTank3q_1_percent: sample(50, 90),
      waterTank3q_2_percent: sample(50, 90),
      waterTank3q_3_percent: sample(50, 90),
      waterTank6q_1_percent: sample(50, 90),
      waterTank6q_2_percent: sample(50, 90),
      pressureSand: sample(1.8, 2.6),
      pressureCarbon: sample(0.9, 1.6),
      pressureResin: sample(0.8, 1.4),
      diffpressureRO1: sample(0.4, 1.2),
      diffpressureRO2: sample(0.4, 1.2),
      diff_pressure_1_analog: sample(3900, 5000, 0),
      diff_pressure_2_analog: sample(3900, 5000, 0),
      pressure_1_analog: sample(7000, 8200, 0),
      pressure_2_analog: sample(8400, 9400, 0),
    },
  };
}

let client;
try {
  client = await mqtt.connectAsync(process.env.MQTT_URL || 'mqtt://127.0.0.1:1883', {
    username: process.env.MQTT_USERNAME || undefined,
    password: process.env.MQTT_PASSWORD || undefined,
    reconnectPeriod: 0,
    connectTimeout: 8000,
  });
} catch (error) {
  console.error('MQTT simulator cannot connect:', error);
  process.exit(1);
}

let timer;
let stopping = false;
async function stop(exitCode = 0) {
  if (stopping) return;
  stopping = true;
  clearTimeout(timer);
  process.exitCode = exitCode;
  await client.endAsync(true);
}

client.on('error', error => {
  console.error('MQTT simulator error:', error);
  void stop(1);
});
client.on('close', () => {
  if (!stopping) {
    console.error('MQTT simulator disconnected.');
    void stop(1);
  }
});
process.once('SIGINT', () => void stop());
process.once('SIGTERM', () => void stop());

async function publish() {
  try {
    const packet = makePacket();
    await client.publishAsync(topic, JSON.stringify(packet), { qos: 1, retain: false });
    if (stopping) return;
    console.log(`Published ${topic} | pH ${packet.data.ph} | flow ${packet.data.flow_rate} m³/h | EDI ${packet.data.EDItankpercent}%`);
    timer = setTimeout(publish, intervalMs);
  } catch (error) {
    if (stopping) return;
    console.error('MQTT simulator publish failed:', error);
    await stop(1);
  }
}

void publish();
