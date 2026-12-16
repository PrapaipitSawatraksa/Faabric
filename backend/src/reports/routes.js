import { Router } from 'express';
import { pool } from '../database/pool.js';
const router = Router();
router.get('/summary', async (_req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT COUNT(*)::int AS telemetry_records, COUNT(DISTINCT device_id)::int AS devices, MAX(recorded_at) AS latest_record FROM telemetry');
    res.json(rows[0]);
  } catch (error) { next(error); }
});
const hour = 60 * 60 * 1000;
const gapMilliseconds = 15 * 60 * 1000;

const metricFields = {
  flow: ['flow_rate', 'flow'],
  conductivity: ['conductivity'],
  resistivity: ['edi_resistivity', 'edi_resistvity'],
  tank_level: ['EDItankpercent', 'tank5_level', 'level_tank_5_percent'],
  feed_level: ['Watertankpercent'],
  tap_level: ['EDItappercent', 'tank1_level'],
  ro1_level: ['RO1percent', 'tank3_level'],
  ro2_level: ['RO2percent', 'tank4_level'],
  ph: ['ph'],
  velocity: ['velocity'],
};

// Read finite numeric telemetry, skipping empty values and malformed readings.
const metricColumns = Object.entries(metricFields).map(([name, keys]) => {
  const values = keys.map(key => {
    const raw = `CASE WHEN jsonb_typeof(payload->'data') = 'object' AND (payload->'data') ? '${key}' THEN payload->'data'->>'${key}' ELSE payload->>'${key}' END`;
    return `CASE WHEN (${raw}) ~ '^[+-]?([0-9]{1,16}([.][0-9]{1,16})?|[.][0-9]{1,16})([eE][+-]?[0-9]{1,2})?$'
      THEN (${raw})::double precision END`;
  });
  const value = values.length === 1 ? values[0] : `COALESCE(${values.join(', ')})`;
  return `${value} AS ${name}`;
}).join(', ');
const averages = Object.keys(metricFields).map(name => `AVG(${name}) AS ${name}`).join(', ');
const stats = Object.keys(metricFields).map(name =>
  `json_build_object('min', MIN(${name}), 'max', MAX(${name})) AS ${name}`).join(', ');

const overviewQuery = `
  WITH devices AS (
    SELECT device_id, MAX(recorded_at) AS last_seen
    FROM telemetry WHERE recorded_at >= $1 AND recorded_at < $2
    GROUP BY device_id
  ), source AS (
    SELECT device_id FROM devices
    WHERE $5::text IS NULL OR device_id = $5::text
    ORDER BY last_seen DESC, device_id LIMIT 1
  ), readings AS (
    SELECT recorded_at, ${metricColumns},
           LAG(recorded_at) OVER (ORDER BY recorded_at, id) AS previous_at
    FROM telemetry
    WHERE device_id = (SELECT device_id FROM source)
      AND recorded_at >= $1 AND recorded_at < $2
  ), trend AS (
    SELECT to_timestamp(floor(extract(epoch FROM recorded_at) / $3) * $3) AS at,
           COUNT(*)::int AS samples, ${averages}
    FROM readings GROUP BY 1
  ), gaps AS (
    SELECT previous_at AS start_at, recorded_at AS end_at
    FROM readings
    WHERE recorded_at - previous_at >= $4::int * INTERVAL '1 millisecond'
  )
  SELECT
    (SELECT device_id FROM source) AS device_id,
    COALESCE((SELECT json_agg(device_id ORDER BY device_id) FROM devices), '[]') AS devices,
    (SELECT row_to_json(s) FROM (SELECT ${stats} FROM readings) s) AS metric_stats,
    (SELECT row_to_json(s) FROM (SELECT COUNT(*)::int AS samples, ${averages} FROM readings) s) AS summary,
    COALESCE((SELECT json_agg(t ORDER BY at) FROM trend t), '[]') AS trend,
    (SELECT COUNT(*)::int FROM gaps) AS gap_count,
    COALESCE((SELECT json_agg(g ORDER BY end_at DESC)
      FROM (SELECT * FROM gaps ORDER BY end_at DESC LIMIT 50) g), '[]') AS gaps
`;

router.get('/overview', async (req, res, next) => {
  const { from, to, device } = req.query;
  const start = typeof from === 'string' ? new Date(from) : new Date(NaN);
  const end = typeof to === 'string' ? new Date(to) : new Date(NaN);
  const duration = end.getTime() - start.getTime();
  if (!(duration > 0 && duration <= 31 * 24 * hour + 2 * hour)) {
    return res.status(400).json({ error: 'Select a valid date range of up to 31 days.' });
  }
  if (device !== undefined && (typeof device !== 'string' || !device || device.length > 256)) {
    return res.status(400).json({ error: 'Invalid telemetry device.' });
  }
  const bucketSeconds = duration > 8 * 24 * hour ? 86400 : duration > 30 * hour ? 3600 : 900;
  try {
    const { rows } = await pool.query(overviewQuery, [start, end, bucketSeconds, gapMilliseconds, device ?? null]);
    res.set('Cache-Control', 'no-store').json({ ...rows[0], bucket_seconds: bucketSeconds });
  } catch (error) {
    next(error);
  }
});
export default router;
