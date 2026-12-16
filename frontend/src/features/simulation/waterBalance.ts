export const reserveThreshold = 0.15;

export type WaterScenario = {
  capacity: number;
  startPercent: number;
  inflow: number;
  demand: number;
  hours: number;
};

function simulateSingleTank({ capacity, startPercent, inflow, demand, hours }: WaterScenario) {
  if (![capacity, startPercent, inflow, demand, hours].every(Number.isFinite) ||
    capacity <= 0 || startPercent < 0 || startPercent > 100 || inflow < 0 || demand < 0 || hours <= 0) {
    throw new RangeError('Invalid water scenario');
  }

  const initial = capacity * (startPercent / 100);
  const net = inflow - demand;
  const emptyTime = net < 0 ? initial / -net : initial === 0 && net === 0 ? 0 : Infinity;
  const fullTime = net > 0 ? (capacity - initial) / net : Infinity;
  const emptyAt = emptyTime <= hours ? emptyTime : null;
  const fullAt = fullTime <= hours ? fullTime : null;
  const end = Math.max(0, Math.min(capacity, initial + net * hours));
  const unmet = emptyAt === null ? 0 : Math.max(0, -net) * (hours - emptyAt);
  const overflow = fullAt === null ? 0 : net * (hours - fullAt);

  const points = [{ hour: 0, volume: initial }];
  if (emptyAt !== null && emptyAt > 0 && emptyAt < hours) points.push({ hour: emptyAt, volume: 0 });
  if (fullAt !== null && fullAt > 0 && fullAt < hours) points.push({ hour: fullAt, volume: capacity });
  points.push({ hour: hours, volume: end });

  return { end, emptyAt, emptyTime: Number.isFinite(emptyTime) ? emptyTime : null, fullAt, unmet, overflow, points };
}

function sampleSingleTank(scenario: WaterScenario, hour: number) {
  const elapsed = Math.max(0, Math.min(scenario.hours, hour));
  const initial = scenario.capacity * (scenario.startPercent / 100);
  const result = elapsed > 0 ? simulateSingleTank({ ...scenario, hours: elapsed }) : null;
  const volume = result?.end ?? initial;
  const delivered = volume === 0 ? Math.min(scenario.demand, scenario.inflow) : scenario.demand;

  return {
    volume,
    level: 100 * volume / scenario.capacity,
    delivered,
    unmet: result?.unmet ?? 0,
    overflow: result?.overflow ?? 0,
  };
}

function timeToFillReceiver(scenario: WaterScenario, receiverCapacity: number) {
  const { capacity, startPercent, demand, inflow } = scenario;
  if (demand === 0) return Infinity;
  const emptyAt = demand > inflow ? capacity * startPercent / 100 / (demand - inflow) : Infinity;
  const atRequestedRate = receiverCapacity / demand;
  if (atRequestedRate <= emptyAt) return atRequestedRate;
  return inflow > 0 ? emptyAt + (receiverCapacity - emptyAt * demand) / inflow : Infinity;
}

export function sampleWaterBalance(scenario: WaterScenario, hour: number, receiverCapacity?: number, blocked = false) {
  if (blocked) {
    const sample = sampleSingleTank({ ...scenario, demand: 0 }, hour);
    return { ...sample, transferred: 0, unmet: scenario.demand * Math.max(0, Math.min(hour, scenario.hours)) };
  }
  if (receiverCapacity === undefined) return { ...sampleSingleTank(scenario, hour), transferred: 0 };
  const elapsed = Math.max(0, Math.min(scenario.hours, hour));
  const fillAt = timeToFillReceiver(scenario, receiverCapacity);
  const pumpingTime = Math.min(elapsed, fillAt);
  const before = sampleSingleTank(scenario, pumpingTime);
  const transferred = elapsed >= fillAt ? receiverCapacity : Math.max(0, scenario.demand * pumpingTime - before.unmet);
  if (elapsed < fillAt) return { ...before, transferred };

  const after = sampleSingleTank({
    ...scenario, startPercent: 100 * before.volume / scenario.capacity, demand: 0,
  }, elapsed - pumpingTime);
  return {
    ...after, transferred, unmet: Math.max(0, scenario.demand * elapsed - transferred),
    overflow: before.overflow + after.overflow,
  };
}

export function simulateWaterBalance(scenario: WaterScenario, receiverCapacity?: number, blocked = false) {
  if (blocked) return { ...simulateSingleTank({ ...scenario, demand: 0 }), unmet: scenario.demand * scenario.hours };
  const single = simulateSingleTank(scenario);
  if (receiverCapacity === undefined) return single;
  const fillAt = timeToFillReceiver(scenario, receiverCapacity);
  const emptyTime = single.emptyTime !== null && single.emptyTime <= fillAt ? single.emptyTime : null;
  const emptyAt = emptyTime !== null && emptyTime <= scenario.hours ? emptyTime : null;
  const fullBeforeTransferStops = single.fullAt !== null && single.fullAt <= fillAt ? single.fullAt : null;
  const fullAfterTransferStops = scenario.inflow > 0 && fillAt < scenario.hours
    ? fillAt + (scenario.capacity - sampleSingleTank(scenario, fillAt).volume) / scenario.inflow : null;
  const fullEvent = fullBeforeTransferStops ?? fullAfterTransferStops;
  const fullAt = fullEvent !== null && fullEvent <= scenario.hours ? fullEvent : null;
  const times = Array.from(new Set([0, scenario.hours, fillAt, emptyAt, fullAt]
    .filter((hour): hour is number => hour !== null && hour >= 0 && hour <= scenario.hours))).sort((a, b) => a - b);
  const end = sampleWaterBalance(scenario, scenario.hours, receiverCapacity);
  return {
    end: end.volume, unmet: end.unmet, overflow: end.overflow, emptyAt, emptyTime, fullAt,
    points: times.map(hour => ({ hour, volume: sampleWaterBalance(scenario, hour, receiverCapacity).volume })),
  };
}

export type ValveChange = { hour: number; blocked: boolean };

export function sampleValveTimeline(scenario: WaterScenario, hour: number, capacity: number, changes: ValveChange[]) {
  const end = Math.max(0, Math.min(hour, scenario.hours));
  let start = 0;
  let volume = scenario.capacity * scenario.startPercent / 100;
  let transferred = 0;
  let unmet = 0;
  let overflow = 0;
  let blocked = false;

  function segment(duration: number) {
    return sampleWaterBalance(
      { ...scenario, startPercent: 100 * volume / scenario.capacity },
      duration, Math.max(0, capacity - transferred), blocked,
    );
  }

  for (const change of changes) {
    if (change.hour > end) break;
    const part = segment(change.hour - start);
    volume = part.volume;
    transferred += part.transferred;
    unmet += part.unmet;
    overflow += part.overflow;
    start = change.hour;
    blocked = change.blocked;
  }

  const part = segment(end - start);
  return {
    ...part, transferred: transferred + part.transferred,
    unmet: unmet + part.unmet, overflow: overflow + part.overflow,
  };
}
