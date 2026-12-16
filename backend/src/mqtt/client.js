import mqtt from 'mqtt';
import { pool } from '../database/pool.js';

let mqttState = 'disconnected';

export function getMqttStatus() {
  return { state: mqttState, connected: mqttState === 'connected' };
}

export function startMqtt() {
  const topicFilter = process.env.MQTT_TOPIC || 'dplus/EDI';
  const airTopicFilter = process.env.MQTT_AIR_TOPIC?.trim();
  const subscriptions = [...new Set(airTopicFilter ? [topicFilter, airTopicFilter] : [topicFilter])];
  const client = mqtt.connect(process.env.MQTT_URL || 'mqtt://localhost:1883', {
    username: process.env.MQTT_USERNAME || undefined,
    password: process.env.MQTT_PASSWORD || undefined
  });
  mqttState = 'connecting';
  client.on('connect', () => {
    client.subscribe(subscriptions, (error, granted) => {
      if (!client.connected) return;
      if (error || !granted?.length || granted.some(entry => entry.qos >= 128)) {
        mqttState = 'disconnected';
        console.error('MQTT subscription rejected:', error?.message ?? subscriptions.join(', '));
        return;
      }
      mqttState = 'connected';
      console.log('MQTT subscribed:', subscriptions.join(', '));
    });
  });
  client.on('reconnect', () => { mqttState = 'reconnecting'; });
  client.on('close', () => { mqttState = 'disconnected'; });
  client.on('offline', () => { mqttState = 'disconnected'; });
  client.on('message', async (topic, buffer) => {
    try {
      const payload = JSON.parse(buffer.toString());
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        throw new TypeError('Expected a JSON object');
      }
      const deviceId = String(payload.device_id || payload.deviceId || 'EDI01');
      await pool.query(
        'INSERT INTO telemetry (device_id, topic, payload) VALUES ($1, $2, $3::jsonb)',
        [deviceId, topic, JSON.stringify(payload)]
      );
    } catch (error) {
      console.error('Telemetry message rejected:', error.message);
    }
  });
  client.on('error', (error) => {
    mqttState = 'disconnected';
    // TCP failures can arrive as AggregateError with an empty message.
    console.error('MQTT error:', error);
  });
  return client;
}
