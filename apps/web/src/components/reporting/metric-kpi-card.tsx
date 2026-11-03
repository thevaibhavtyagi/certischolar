import React from 'react';
import { LucideIcon } from 'lucide-react';
import { Badge } from '../ui/badge';

interface MetricKpiCardProps {
  title: string;
  value: string | number;
  subtext: string;
  icon: LucideIcon;
  badge?: string;
  badgeVariant?: 'default' | 'success' | 'warning' | 'purple';
}

export function MetricKpiCard({
  title,
  value,
  subtext,
  icon: Icon,
  badge,
  badgeVariant = 'default',
}: MetricKpiCardProps) {
  const getBadgeClass = () => {
    switch (badgeVariant) {
      case 'success':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'warning':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'purple':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      default:
        return 'bg-blue-50 text-blue-700 border-blue-200';
    }
  };

  return (
    <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-xs flex flex-col justify-between hover:border-slate-300 transition-colors">
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
          {title}
        </span>
        <div className="p-2 bg-slate-50 rounded-lg text-slate-700 border border-slate-100">
          <Icon className="h-4 w-4" />
        </div>
      </div>

      <div>
        <div className="text-2xl font-black text-slate-900 tracking-tight mb-1">
          {value}
        </div>
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
          <span className="text-xs text-slate-500 truncate">{subtext}</span>
          {badge && (
            <Badge variant="outline" className={`text-[10px] font-semibold ${getBadgeClass()}`}>
              {badge}
            </Badge>
          )}
        </div>
      </div>
    </div>
  );
}
