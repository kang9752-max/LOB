
import { ProcessStep, LineMetrics } from '../types';

export const calculateMetrics = (steps: ProcessStep[], targetOutput: number = 0): LineMetrics => {
  if (steps.length === 0) return { lob: 0, uph: 0, upd: 0, upmh: 0, taktTime: 0, bottleneck: 0 };

  const totalCycleTime = steps.reduce((acc, step) => acc + step.cycleTime, 0);
  const totalWorkers = steps.reduce((acc, step) => acc + step.workerCount, 0);
  const bottleneckTime = Math.max(...steps.map(s => s.cycleTime / s.workerCount));
  
  const lob = (totalCycleTime / (steps.length * bottleneckTime * totalWorkers)) * 100; // Simplified for UI
  const realLob = (totalCycleTime / (totalWorkers * bottleneckTime)) * 100;
  
  const uph = 3600 / bottleneckTime;
  const upd = uph * 8; // 8 hour shift
  const upmh = uph / totalWorkers;
  const taktTime = targetOutput > 0 ? (8 * 3600) / targetOutput : 0;

  return {
    lob: Math.min(realLob, 100),
    uph: Math.floor(uph),
    upd: Math.floor(upd),
    upmh: Number(upmh.toFixed(2)),
    taktTime: Number(taktTime.toFixed(1)),
    bottleneck: Number(bottleneckTime.toFixed(1))
  };
};
