import { useEffect, useRef, useState } from 'react';
import { sampleWaterBalance, sampleValveTimeline, type ValveChange, type WaterScenario } from './waterBalance';

const playbackMs = 15000;
export const initialScenario: WaterScenario = { capacity: 5, startPercent: 80, inflow: 0.4, demand: 0.7, hours: 12 };

export function useWaterPlayback(receiver?: { capacity?: number; blocked?: boolean }, scope = "", capacity?: number) {
  const [scenarios, setScenarios] = useState<Record<string, WaterScenario>>({});
  const defaults = capacity === undefined ? initialScenario : { ...initialScenario, capacity };
  const scenario = scenarios[scope] ?? defaults;
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<1 | 2 | 4>(1);
  const [progress, setProgress] = useState(0);
  const position = useRef(0);
  const [valveChanges, setValveChanges] = useState<ValveChange[]>([]);
  const elapsed = scenario.hours * progress;
  const receiverCapacity = receiver ? receiver.capacity ?? scenario.capacity : undefined;
  const transferBlocked = receiver?.blocked ?? false;
  function sampleAt(hour: number) {
    return receiverCapacity !== undefined && valveChanges.length
      ? sampleValveTimeline(scenario, hour, receiverCapacity, valveChanges)
      : sampleWaterBalance(scenario, hour, receiverCapacity, transferBlocked);
  }
  const sample = sampleAt(elapsed);
  const receiverLevel = receiverCapacity ? 100 * sample.transferred / receiverCapacity : 0;
  const snapshot = useRef({ elapsed, level: sample.level, volume: sample.volume });
  const receiverSnapshot = useRef({ elapsed, level: receiverLevel, volume: sample.transferred });

  useEffect(() => {
    snapshot.current = { elapsed, level: sample.level, volume: sample.volume };
    receiverSnapshot.current = { elapsed, level: receiverLevel, volume: sample.transferred };
  }, [elapsed, sample.level, sample.volume, receiverLevel, sample.transferred]);

  function updatePosition(value: number) {
    position.current = value;
    setProgress(value);
  }

  function seek(value: number) {
    setPlaying(false);
    updatePosition(value);
  }

  function recordValveChange(blocked: boolean) {
    if (receiverCapacity === undefined || blocked === transferBlocked) return;
    const hour = scenario.hours * position.current;
    setProgress(position.current);
    setValveChanges(current => [
      ...(hour === 0 ? [] : current.length
        ? current.filter(change => change.hour < hour)
        : [{ hour: 0, blocked: transferBlocked }]),
      { hour, blocked },
    ]);
  }

  function reset() {
    seek(0);
    setValveChanges([]);
  }

  function toggle() {
    if (!playing && position.current >= 1) {
      updatePosition(0);
      setValveChanges([]);
    }
    setPlaying(value => !value);
  }

  function run(next: WaterScenario, startingProgress = 0, targetScope = scope) {
    seek(startingProgress);
    setValveChanges([]);
    setScenarios(current => ({ ...current, [targetScope]: next }));
  }

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let lastTime: number | null = null;
    let lastUpdate = -Infinity;

    function step(time: number) {
      if (lastTime !== null) position.current = Math.min(1, position.current + Math.min(time - lastTime, 100) * speed / playbackMs);
      lastTime = time;

      if (time - lastUpdate >= 40 || position.current >= 1) {
        lastUpdate = time;
        setProgress(position.current);
      }
      if (position.current < 1) frame = window.requestAnimationFrame(step);
      else setPlaying(false);
    }

    frame = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(frame);
  }, [playing, speed]);

  return { scenario, defaults, playing, progress, elapsed, sample, snapshot, receiverSnapshot, receiverCapacity, transferBlocked, valveChanges, sampleAt, recordValveChange, reset, seek, toggle, speed, setSpeed, run };
}

export type WaterPlayback = ReturnType<typeof useWaterPlayback>;
