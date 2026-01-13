
import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, ReferenceLine } from 'recharts';
import { ProcessStep } from '../types';

interface PitchDiagramProps {
  steps: ProcessStep[];
  taktTime?: number;
}

const PitchDiagram: React.FC<PitchDiagramProps> = ({ steps, taktTime }) => {
  const data = steps.map(s => ({
    name: s.name,
    time: s.cycleTime / s.workerCount,
    rawTime: s.cycleTime,
    workers: s.workerCount
  }));

  const maxTime = Math.max(...data.map(d => d.time), 0);

  return (
    <div className="h-[450px] w-full bg-white p-4 rounded-xl shadow-sm border border-slate-200">
      <h3 className="text-lg font-semibold mb-4 text-slate-700 flex items-center gap-2">
        <i className="fa-solid fa-chart-simple text-blue-500"></i>
        Pitch Diagram (Cycle Time per Worker)
      </h3>
      <ResponsiveContainer width="100%" height="85%">
        <BarChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 80 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis 
            dataKey="name" 
            fontSize={10} 
            interval={0} 
            angle={-90} 
            textAnchor="end" 
            height={100} 
            dy={10}
          />
          <YAxis label={{ value: 'Sec', angle: -90, position: 'insideLeft' }} />
          <Tooltip 
            contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
            formatter={(value: number) => [`${value.toFixed(1)}s`, 'Adjusted Cycle Time']}
          />
          {taktTime && taktTime > 0 && (
            <ReferenceLine y={taktTime} stroke="red" strokeDasharray="5 5" label={{ position: 'right', value: `Takt: ${taktTime}s`, fill: 'red', fontSize: 10 }} />
          )}
          <Bar dataKey="time" radius={[4, 4, 0, 0]}>
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.time === maxTime ? '#ef4444' : '#3b82f6'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export default PitchDiagram;
