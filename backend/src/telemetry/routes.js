import { Router } from 'express';
import { pool } from '../database/pool.js';
const router = Router();
const historyRanges = {
  '1h': ['1 hour', '30 seconds'],
  '24h': ['24 hours', '10 minutes'],
  '7d': ['7 days', '1 hour'],
};
function validTopic(topic) {
  return topic === undefined || (typeof topic === 'string' && topic.trim() !== '' && topic.length <= 1024);
}

router.get('/latest', async (req, res, next) => {
  try {
    const { topic, device, subtopics } = req.query;
    if (!validTopic(topic)) return res.status(400).json({ error: 'Invalid MQTT topic' });
    if (subtopics !== undefined && (subtopics !== '1' || topic === undefined)) {
      return res.status(400).json({ error: 'Subtopic filtering requires an MQTT topic' });
    }
    if (device !== undefined && (typeof device !== 'string' || !device.trim() || device.length > 256)) {
      return res.status(400).json({ error: 'Invalid telemetry device' });
    }
    const { rows } = await pool.query(
      `SELECT device_id, topic, recorded_at, payload FROM telemetry
       WHERE ($1::text IS NULL OR topic = $1 OR ($3::boolean AND starts_with(topic, $1 || '/')))
         AND ($2::text IS NULL OR device_id = $2)
       ORDER BY recorded_at DESC, id DESC LIMIT 1`,
      [topic ?? null, device ?? null, subtopics === '1'],
    );
    res.json(rows[0] || null);
  } catch (error) { next(error); }
});
router.get('/history', async (req, res, next) => {
  try {
    const { range, device, topic } = req.query;
    if (!validTopic(topic)) return res.status(400).json({ error: 'Invalid MQTT topic' });
    if (range !== undefined) {
      if (typeof range !== 'string' || !Object.hasOwn(historyRanges, range) ||
          typeof device !== 'string' || !device.trim() || device.length > 256) {
        return res.status(400).json({ error: 'Invalid history range or device' });
      }
      const [duration, step] = historyRanges[range];
      // One recent reading per interval keeps long ranges small and uses the device/time index.
      const { rows } = await pool.query(
        `SELECT sample.device_id, sample.topic, sample.recorded_at, sample.payload
           FROM generate_series(NOW() - $2::interval, NOW(), $3::interval) AS slots(bucket)
           CROSS JOIN LATERAL (
             SELECT device_id, topic, recorded_at, payload
               FROM telemetry
              WHERE device_id = $1
                AND ($4::text IS NULL OR topic = $4)
                AND recorded_at >= slots.bucket
                AND recorded_at < slots.bucket + $3::interval
                AND recorded_at <= NOW()
              ORDER BY recorded_at DESC
              LIMIT 1
           ) AS sample
          ORDER BY sample.recorded_at DESC`,
        [device, duration, step, topic ?? null],
      );
      return res.json(rows);
    }
    const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 1000);
    const { rows } = await pool.query('SELECT device_id, topic, recorded_at, payload FROM telemetry WHERE ($2::text IS NULL OR topic = $2) ORDER BY recorded_at DESC LIMIT $1', [limit, topic ?? null]);
    res.json(rows);
  } catch (error) { next(error); }
});
export default router;
