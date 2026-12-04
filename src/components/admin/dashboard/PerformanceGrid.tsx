import React from 'react';
import { PerformanceMetric } from '@/constants/api/admin/dashboardData';

interface Props {
  metrics: PerformanceMetric[];
}

export const PerformanceGrid: React.FC<Props> = ({ metrics }) => {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 sm:p-5 shadow-2xs">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-gray-900 text-sm">Performance overview</h3>
        <span className="h-1.5 w-10 rounded-full bg-[#00A896]/25" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4">
        {metrics.map((metric, idx) => (
          <div
            key={idx}
            className={`border rounded-xl p-4 flex flex-col justify-between transition-colors ${
              idx === 0
                ? 'border-teal-200 bg-teal-50/25 hover:border-teal-300'
                : 'border-gray-200 bg-white hover:border-teal-200'
            }`}
          >
            <h4 className="text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-2">{metric.title}</h4>
            <div className="text-2xl sm:text-3xl font-bold text-gray-900 mb-4">{metric.mainValue}</div>
            
            {metric.subMetrics ? (
              <div className="flex space-x-4 text-xs font-medium">
                {metric.subMetrics.map((sub, i) => (
                  <div key={i} className="flex flex-col">
                    <span className="font-bold text-gray-900">{sub.value}</span>
                    <span className={sub.color}>{sub.label}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-xs text-gray-500">
                <span className={`${metric.trendColor} font-medium`}>{metric.trend}</span> {metric.trendText}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};