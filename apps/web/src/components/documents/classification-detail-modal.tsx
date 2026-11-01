'use client';

import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '../ui/dialog';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Progress } from '../ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../ui/table';
import {
  Tag,
  AlertTriangle,
  Loader2,
  RotateCcw,
  Shield,
  Layers,
} from 'lucide-react';
import { DocumentCategory, UserRole } from '@certischolar/shared';
import { useClassification, useOverrideClassification } from '../../hooks/use-classification.js';
import { useAuth } from '../../hooks/use-auth.js';

interface ClassificationDetailModalProps {
  documentId: string;
  documentFilename: string;
  isOpen: boolean;
  onClose: () => void;
}

const categoryLabels: Record<string, string> = {
  [DocumentCategory.ACADEMIC_MARKSHEET]: 'Academic Marksheet / Transcript',
  [DocumentCategory.INCOME_CERTIFICATE]: 'Income Certificate',
  [DocumentCategory.IDENTITY_DOCUMENT]: 'Identity Document (Aadhaar/Passport/Voter)',
  [DocumentCategory.CASTE_CATEGORY_CERTIFICATE]: 'Caste / Category Certificate',
  [DocumentCategory.DOMICILE_RESIDENCE_CERTIFICATE]: 'Domicile / Residence Certificate',
  [DocumentCategory.ADMISSION_ENROLLMENT_PROOF]: 'College Admission / Fee Receipt',
  [DocumentCategory.OTHER_SUPPORTING]: 'Generic Supporting Document',
  [DocumentCategory.UNKNOWN_UNSUPPORTED]: 'Unknown / Unsupported Document',
};

export function ClassificationDetailModal({
  documentId,
  documentFilename,
  isOpen,
  onClose,
}: ClassificationDetailModalProps) {
  const { user } = useAuth();
  const { data: classification, isLoading, isError, error, refetch } = useClassification(
    documentId,
    isOpen
  );
  const overrideMutation = useOverrideClassification();

  const [selectedCategory, setSelectedCategory] = useState<DocumentCategory>(
    DocumentCategory.ACADEMIC_MARKSHEET
  );
  const [overrideReason, setOverrideReason] = useState('');

  const isOfficerOrAdmin =
    user?.role === UserRole.VERIFICATION_OFFICER || user?.role === UserRole.ADMIN;

  const handleOverrideSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideReason.trim()) return;

    await overrideMutation.mutateAsync({
      documentId,
      newCategory: selectedCategory,
      reason: overrideReason.trim(),
    });

    setOverrideReason('');
  };

  const conf = classification?.confidence ?? 0;
  const confPct = Math.round(conf * 100);

  let confColor = 'text-emerald-600';
  if (conf < 0.40) {
    confColor = 'text-rose-600';
  } else if (conf < 0.75) {
    confColor = 'text-amber-600';
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader className="px-6 pt-6 pb-4 border-b">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <DialogTitle className="text-lg font-bold flex items-center gap-2">
                <Tag className="h-5 w-5 text-indigo-600" />
                Document Classification Breakdown
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Document: <span className="font-semibold text-foreground">{documentFilename}</span>
              </DialogDescription>
            </div>
            {classification && (
              <Badge
                variant={classification.confidence >= 0.75 ? 'outline' : 'secondary'}
                className="text-xs px-2.5 py-1"
              >
                {categoryLabels[classification.detectedCategory] || classification.detectedCategory}
              </Badge>
            )}
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {isLoading && (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-2">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-sm">Loading classification signals...</p>
            </div>
          )}

          {isError && (
            <div className="p-6 text-center space-y-3">
              <AlertTriangle className="h-10 w-10 text-amber-500 mx-auto" />
              <h3 className="font-semibold text-sm">Classification Data Unavailable</h3>
              <p className="text-xs text-muted-foreground max-w-md mx-auto">
                {error?.message || 'Classification is pending or could not be loaded.'}
              </p>
              <Button size="sm" variant="outline" onClick={() => refetch()} className="gap-2">
                <RotateCcw className="h-3.5 w-3.5" /> Retry
              </Button>
            </div>
          )}

          {classification && (
            <Tabs defaultValue="overview" className="w-full">
              <TabsList className="grid grid-cols-3 mb-4">
                <TabsTrigger value="overview">Overview & Confidence</TabsTrigger>
                <TabsTrigger value="evidence">
                  Evidence Signals ({classification.matchedSignals.length})
                </TabsTrigger>
                <TabsTrigger value="override" disabled={!isOfficerOrAdmin}>
                  Manual Override
                </TabsTrigger>
              </TabsList>

              {/* TAB 1: OVERVIEW & CONFIDENCE */}
              <TabsContent value="overview" className="space-y-4">
                {/* Confidence Card */}
                <div className="rounded-lg border bg-card p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">
                        Classification Confidence
                      </p>
                      <h4 className={`text-2xl font-bold font-mono ${confColor}`}>
                        {confPct}%
                      </h4>
                    </div>
                    <Badge variant={classification.requiresReview ? 'destructive' : 'outline'}>
                      {classification.requiresReview ? 'Human Review Required' : 'Auto-Classified'}
                    </Badge>
                  </div>
                  <Progress value={confPct} className="h-2" />
                  <p className="text-xs text-muted-foreground">
                    {conf >= 0.75
                      ? 'High confidence match. Document meets the threshold for automatic profile routing.'
                      : conf >= 0.40
                      ? 'Moderate confidence. Flagged for officer review due to sparse keywords or ambiguous structure.'
                      : 'Low confidence match. Escalated for verification officer confirmation.'}
                  </p>
                </div>

                {/* Declared vs Detected Mismatch Alert */}
                {classification.mismatchDetected && (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/40 p-4 flex gap-3 text-amber-800 dark:text-amber-300">
                    <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <h5 className="text-sm font-semibold">Declared Type Mismatch Detected</h5>
                      <p className="text-xs leading-relaxed">
                        The student declared this document as{' '}
                        <strong className="underline">{classification.declaredCategory}</strong>, but
                        the OCR analysis detected it as{' '}
                        <strong className="underline">
                          {categoryLabels[classification.detectedCategory] || classification.detectedCategory}
                        </strong>
                        . Pipeline paused for Verification Officer confirmation.
                      </p>
                    </div>
                  </div>
                )}

                {/* Meta details grid */}
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-md border p-3 space-y-1 bg-muted/20">
                    <span className="text-muted-foreground font-medium">Detected Category</span>
                    <p className="font-semibold text-foreground">
                      {categoryLabels[classification.detectedCategory] || classification.detectedCategory}
                    </p>
                    {classification.detectedSubcategory && (
                      <span className="text-[11px] text-muted-foreground block">
                        Subtype: {classification.detectedSubcategory}
                      </span>
                    )}
                  </div>

                  <div className="rounded-md border p-3 space-y-1 bg-muted/20">
                    <span className="text-muted-foreground font-medium">Extraction Profile Assigned</span>
                    <p className="font-mono text-[11px] font-semibold text-foreground">
                      {classification.extractionProfileId}
                    </p>
                    <span className="text-[11px] text-muted-foreground block">
                      Target for Module M4
                    </span>
                  </div>
                </div>

                {/* Alternative Predictions */}
                {classification.alternativePredictions.length > 0 && (
                  <div className="rounded-lg border p-3 space-y-2">
                    <h5 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                      <Layers className="h-3.5 w-3.5" /> Alternative Category Matches
                    </h5>
                    <div className="space-y-2">
                      {classification.alternativePredictions.map((alt, idx) => (
                        <div key={idx} className="flex items-center justify-between text-xs">
                          <span className="font-medium">
                            {categoryLabels[alt.category] || alt.category}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="text-muted-foreground text-[11px]">{alt.reason}</span>
                            <span className="font-mono font-semibold">
                              {Math.round(alt.confidence * 100)}%
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Manual Override Indicator */}
                {classification.manualOverride && (
                  <div className="rounded-lg border border-indigo-200 bg-indigo-50/50 dark:bg-indigo-950/20 p-3 text-xs space-y-1">
                    <span className="font-semibold text-indigo-900 dark:text-indigo-300 flex items-center gap-1">
                      <Shield className="h-3.5 w-3.5" /> Manually Overridden by Officer
                    </span>
                    <p className="text-muted-foreground">
                      Changed from <span className="line-through">{classification.manualOverride.previousCategory}</span> to{' '}
                      <strong>{classification.manualOverride.newCategory}</strong>.
                    </p>
                    <p className="text-[11px] text-muted-foreground italic">
                      Reason: &quot;{classification.manualOverride.reason}&quot;
                    </p>
                  </div>
                )}
              </TabsContent>

              {/* TAB 2: EVIDENCE SIGNALS */}
              <TabsContent value="evidence" className="space-y-3">
                <div className="rounded-lg border overflow-hidden">
                  <Table className="text-xs">
                    <TableHeader>
                      <TableRow className="bg-muted/40">
                        <TableHead>Matched Evidence Term</TableHead>
                        <TableHead>Zone</TableHead>
                        <TableHead>Page</TableHead>
                        <TableHead className="text-right">Weight</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {classification.matchedSignals.map((signal, idx) => (
                        <TableRow key={idx}>
                          <TableCell className="font-medium">{signal.term}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-[10px] uppercase font-mono">
                              {signal.zone || 'body'}
                            </Badge>
                          </TableCell>
                          <TableCell>Page {signal.page}</TableCell>
                          <TableCell className="text-right font-mono font-semibold text-emerald-600">
                            +{signal.weight}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                <div className="rounded-md border p-3 bg-muted/30 text-xs text-muted-foreground space-y-1">
                  <p className="font-semibold text-foreground">Explainability Disclaimer</p>
                  <p className="text-[11px] leading-relaxed">
                    Document classification relies on optical character presence, spatial keywords, and layout
                    geometry. It establishes only what the document appears to be, not whether it is authentic.
                    Official document genuineness is strictly determined in Module M7.
                  </p>
                </div>
              </TabsContent>

              {/* TAB 3: MANUAL OVERRIDE (OFFICERS ONLY) */}
              <TabsContent value="override" className="space-y-4">
                <form onSubmit={handleOverrideSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">
                      Select Verified Document Category
                    </label>
                    <select
                      value={selectedCategory}
                      onChange={(e) => setSelectedCategory(e.target.value as DocumentCategory)}
                      className="w-full text-xs rounded-md border border-input bg-background px-3 py-2"
                    >
                      {Object.entries(categoryLabels).map(([cat, label]) => (
                        <option key={cat} value={cat}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground">
                      Override Justification / Reason (Audited)
                    </label>
                    <textarea
                      rows={3}
                      value={overrideReason}
                      onChange={(e) => setOverrideReason(e.target.value)}
                      placeholder="e.g., Verified visually that header contains State Board seal. Changing category from Unclassified to Academic Marksheet."
                      className="w-full text-xs rounded-md border border-input bg-background p-2.5 resize-none focus:outline-none focus:ring-1 focus:ring-ring"
                      required
                    />
                  </div>

                  <Button
                    type="submit"
                    size="sm"
                    disabled={overrideMutation.isPending || !overrideReason.trim()}
                    className="gap-2"
                  >
                    {overrideMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Confirm Override & Resume Pipeline
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
