import React from 'react';
import { PerformanceMetric } from '@/constants/api/admin/dashboardData';

interface Props {
  metrics: PerformanceMetric[];
}

export const PerformanceGrid: React.FC<Props> = ({ metrics }) => {
  return (
    <div className="bg-white border border-gray-200/90 rounded-xl p-4 shadow-2xs">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold text-gray-800 text-sm">Performance Overview</h3>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
        {metrics.map((metric, idx) => (
          <div
            key={idx}
            className={`border rounded-xl px-3.5 py-3 flex flex-col justify-between transition-colors ${
              idx === 0
                ? 'border-teal-200 bg-teal-50/25 hover:border-teal-300'
                : 'border-gray-200/90 bg-white hover:border-teal-200'
            }`}
          >
            <h4 className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider truncate">
              {metric.title}
            </h4>
            <div className="text-2xl font-bold text-gray-900 tracking-tight tabular-nums my-1.5">
              {metric.mainValue}
            </div>
            
            {metric.subMetrics ? (
              <div className="flex items-center gap-3 text-[11px] font-medium">
                {metric.subMetrics.map((sub, i) => (
                  <div key={i} className="flex items-baseline gap-1">
                    <span className="font-bold text-gray-900 tabular-nums">{sub.value}</span>
                    <span className={sub.color}>{sub.label}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-[11.5px] text-gray-500 truncate">
                <span className={`${metric.trendColor} font-semibold`}>{metric.trend}</span> {metric.trendText}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};