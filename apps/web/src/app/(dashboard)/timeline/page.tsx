'use client';

import React from 'react';
import { TimelineFeed } from '../../../components/timeline/timeline-feed';
import { History } from 'lucide-react';
import { Badge } from '../../../components/ui/badge';

export default function TimelinePage() {
  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200/80 rounded-xl p-6 shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-1.5 bg-emerald-100 text-emerald-700 rounded-md">
              <History className="h-4 w-4" />
            </span>
            <Badge variant="outline" className="text-xs bg-emerald-50 text-emerald-700 border-emerald-200 font-semibold">
              Module M10 Unified Timeline
            </Badge>
          </div>
          <h1 className="text-xl font-black text-slate-900 tracking-tight">
            Application & Verification Timeline
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Transparent, chronological tracking of all document processing stages, OCR extractions, officer reviews, and scholarship eligibility evaluations.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge className="bg-slate-900 text-white font-mono text-xs">
            Live Audit Stream
          </Badge>
        </div>
      </div>

      {/* Main Unified Timeline Stream */}
      <TimelineFeed showStagesSummary={true} />
    </div>
  );
}
