'use client';

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Textarea } from '../ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import {
  Plus,
  Trash2,
  Sliders,
  Award,
  CheckCircle2,
  FileCheck,
} from 'lucide-react';
import {
  useCreateScholarship,
  useUpdateScholarship,
} from '../../hooks/use-scholarships';
import {
  DocumentCategory,
  type ScholarshipItem,
  type ScholarshipCriterion,
  type RuleCategory,
  type RuleOperator,
} from '@certischolar/shared';

interface ScholarshipRuleBuilderModalProps {
  isOpen: boolean;
  onClose: () => void;
  scholarshipToEdit?: ScholarshipItem | null;
}

export function ScholarshipRuleBuilderModal({
  isOpen,
  onClose,
  scholarshipToEdit,
}: ScholarshipRuleBuilderModalProps) {
  const isEditing = Boolean(scholarshipToEdit);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [fundingOrganization, setFundingOrganization] = useState('');
  const [category, setCategory] = useState('General Merit');
  const [grantAmount, setGrantAmount] = useState<number>(50000);
  const [academicYear, setAcademicYear] = useState('2026-2027');
  const [maxRecipients, setMaxRecipients] = useState<number>(100);
  const [isActive, setIsActive] = useState(true);

  const [criteria, setCriteria] = useState<ScholarshipCriterion[]>([]);
  const [requiredDocs, setRequiredDocs] = useState<DocumentCategory[]>([]);

  const createMutation = useCreateScholarship();
  const updateMutation = useUpdateScholarship();

  useEffect(() => {
    if (scholarshipToEdit) {
      setCode(scholarshipToEdit.code);
      setName(scholarshipToEdit.name);
      setDescription(scholarshipToEdit.description);
      setFundingOrganization(scholarshipToEdit.fundingOrganization);
      setCategory(scholarshipToEdit.category);
      setGrantAmount(scholarshipToEdit.grantAmount);
      setAcademicYear(scholarshipToEdit.academicYear);
      setMaxRecipients(scholarshipToEdit.maxRecipients);
      setIsActive(scholarshipToEdit.isActive);
      setCriteria(scholarshipToEdit.criteria || []);
      setRequiredDocs(scholarshipToEdit.requiredDocumentCategories || []);
    } else {
      // Default new template
      setCode('');
      setName('');
      setDescription('');
      setFundingOrganization('');
      setCategory('Merit');
      setGrantAmount(60000);
      setAcademicYear('2026-2027');
      setMaxRecipients(100);
      setIsActive(true);
      setCriteria([
        {
          criterionId: 'crit_' + Date.now().toString(36),
          category: 'academic',
          name: 'Minimum Qualifying Percentage',
          fieldPath: 'academic.percentage',
          operator: 'GTE',
          targetValue: 75,
          isMandatory: true,
          weight: 50,
        },
      ]);
      setRequiredDocs([DocumentCategory.ACADEMIC_MARKSHEET]);
    }
  }, [scholarshipToEdit, isOpen]);

  const handleAddCriterion = () => {
    const newCrit: ScholarshipCriterion = {
      criterionId: 'crit_' + Math.random().toString(36).substring(2, 9),
      category: 'academic',
      name: 'New Rule Criterion',
      fieldPath: 'academic.percentage',
      operator: 'GTE',
      targetValue: 70,
      isMandatory: true,
      weight: 30,
    };
    setCriteria([...criteria, newCrit]);
  };

  const handleRemoveCriterion = (index: number) => {
    setCriteria(criteria.filter((_, idx) => idx !== index));
  };

  const handleUpdateCriterion = (
    index: number,
    field: keyof ScholarshipCriterion,
    value: any
  ) => {
    const updated = [...criteria];
    updated[index] = { ...updated[index], [field]: value } as ScholarshipCriterion;
    setCriteria(updated);
  };

  const handleToggleDoc = (docCat: DocumentCategory) => {
    if (requiredDocs.includes(docCat)) {
      setRequiredDocs(requiredDocs.filter((d) => d !== docCat));
    } else {
      setRequiredDocs([...requiredDocs, docCat]);
    }
  };

  const handleSave = async () => {
    // Process target values for IN/NOT_IN operators if input as string
    const processedCriteria = criteria.map((c) => {
      let tv = c.targetValue;
      if (c.operator === 'IN' || c.operator === 'NOT_IN') {
        if (typeof tv === 'string') {
          tv = tv.split(',').map((s) => s.trim().toUpperCase());
        }
      } else if (c.operator === 'GTE' || c.operator === 'LTE' || c.operator === 'GT' || c.operator === 'LT') {
        if (typeof tv === 'string') {
          tv = parseFloat(tv) || 0;
        }
      }
      return { ...c, targetValue: tv };
    });

    const payload: any = {
      code: code.trim().toUpperCase(),
      name: name.trim(),
      description: description.trim(),
      fundingOrganization: fundingOrganization.trim(),
      category,
      grantAmount: Number(grantAmount),
      academicYear,
      applicationStartDate: new Date('2026-01-01').toISOString(),
      applicationEndDate: new Date('2026-12-31').toISOString(),
      maxRecipients: Number(maxRecipients),
      isActive,
      criteria: processedCriteria,
      requiredDocumentCategories: requiredDocs,
    };

    try {
      if (isEditing && scholarshipToEdit) {
        await updateMutation.mutateAsync({ id: scholarshipToEdit.id, input: payload });
      } else {
        await createMutation.mutateAsync(payload);
      }
      onClose();
    } catch {
      // Toast handled by hooks
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader className="border-b pb-3">
          <DialogTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Sliders className="w-5 h-5 text-indigo-600" />
            {isEditing ? `Edit Scholarship: ${scholarshipToEdit?.code}` : 'Create New Scholarship Rule Definition'}
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            Define eligibility thresholds, operator comparisons, and required verified documents.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2 text-sm">
          {/* General Information */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Scholarship Code
              </label>
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="e.g. MERIT-2026"
                disabled={isEditing}
                className="text-xs font-mono uppercase"
              />
            </div>
            <div className="md:col-span-2">
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Scholarship Name
              </label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. National Merit Fellowship"
                className="text-xs"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Description
            </label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detailed description of scholarship mandate and objectives..."
              rows={2}
              className="text-xs"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Organization
              </label>
              <Input
                value={fundingOrganization}
                onChange={(e) => setFundingOrganization(e.target.value)}
                placeholder="e.g. Ministry of Education"
                className="text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Category
              </label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="text-xs">
                  <SelectValue placeholder="Select Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Merit">Merit</SelectItem>
                  <SelectItem value="Merit-cum-Means">Merit-cum-Means</SelectItem>
                  <SelectItem value="Special Category">Special Category</SelectItem>
                  <SelectItem value="Minority">Minority</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Grant Amount (₹)
              </label>
              <Input
                type="number"
                value={grantAmount}
                onChange={(e) => setGrantAmount(Number(e.target.value))}
                className="text-xs font-semibold"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Max Slots
              </label>
              <Input
                type="number"
                value={maxRecipients}
                onChange={(e) => setMaxRecipients(Number(e.target.value))}
                className="text-xs font-semibold"
              />
            </div>
          </div>

          {/* Dynamic Criteria List */}
          <div className="border-t border-slate-200 pt-3 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <Award className="w-4 h-4 text-indigo-600" />
                Configurable Eligibility Rules ({criteria.length})
              </h4>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddCriterion}
                className="text-xs border-indigo-200 text-indigo-700 hover:bg-indigo-50"
              >
                <Plus className="w-3.5 h-3.5 mr-1" /> Add Rule Criterion
              </Button>
            </div>

            <div className="space-y-3">
              {criteria.map((crit, idx) => (
                <div
                  key={crit.criterionId || idx}
                  className="border border-slate-200 rounded-lg p-3 bg-slate-50 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Input
                      value={crit.name}
                      onChange={(e) => handleUpdateCriterion(idx, 'name', e.target.value)}
                      placeholder="Criterion Name (e.g. Minimum Qualifying Percentage)"
                      className="text-xs font-semibold bg-white flex-1"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemoveCriterion(idx)}
                      className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 h-8 w-8 p-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-2 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-500 font-medium block mb-1">Category</span>
                      <Select
                        value={crit.category}
                        onValueChange={(val: RuleCategory) => handleUpdateCriterion(idx, 'category', val)}
                      >
                        <SelectTrigger className="text-xs bg-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="academic">Academic</SelectItem>
                          <SelectItem value="financial">Financial</SelectItem>
                          <SelectItem value="demographic">Demographic</SelectItem>
                          <SelectItem value="document">Document</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <span className="text-[10px] text-slate-500 font-medium block mb-1">Field Path</span>
                      <Select
                        value={crit.fieldPath}
                        onValueChange={(val) => handleUpdateCriterion(idx, 'fieldPath', val)}
                      >
                        <SelectTrigger className="text-xs bg-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="academic.percentage">academic.percentage</SelectItem>
                          <SelectItem value="academic.sgpa">academic.sgpa</SelectItem>
                          <SelectItem value="academic.isPassed">academic.isPassed</SelectItem>
                          <SelectItem value="financial.annualIncome">financial.annualIncome</SelectItem>
                          <SelectItem value="demographic.category">demographic.category</SelectItem>
                          <SelectItem value="demographic.domicileState">demographic.domicileState</SelectItem>
                          <SelectItem value="verification.incomeCertificateVerified">
                            verification.incomeVerified
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <span className="text-[10px] text-slate-500 font-medium block mb-1">Operator</span>
                      <Select
                        value={crit.operator}
                        onValueChange={(val: RuleOperator) => handleUpdateCriterion(idx, 'operator', val)}
                      >
                        <SelectTrigger className="text-xs bg-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="GTE">&gt;= (Greater or Equal)</SelectItem>
                          <SelectItem value="LTE">&lt;= (Less or Equal)</SelectItem>
                          <SelectItem value="EQ">== (Equals)</SelectItem>
                          <SelectItem value="IN">IN (Member of Array)</SelectItem>
                          <SelectItem value="BOOLEAN_TRUE">BOOLEAN_TRUE</SelectItem>
                          <SelectItem value="BETWEEN">BETWEEN [min, max]</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <span className="text-[10px] text-slate-500 font-medium block mb-1">Target Value</span>
                      <Input
                        value={
                          Array.isArray(crit.targetValue)
                            ? crit.targetValue.join(', ')
                            : String(crit.targetValue ?? '')
                        }
                        onChange={(e) => handleUpdateCriterion(idx, 'targetValue', e.target.value)}
                        placeholder="e.g. 75 or SC, ST, OBC"
                        className="text-xs bg-white"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Required Documents Selector */}
          <div className="border-t border-slate-200 pt-3 space-y-2">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <FileCheck className="w-4 h-4 text-emerald-600" />
              Required Verified Document Certificates
            </h4>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {[
                { cat: DocumentCategory.ACADEMIC_MARKSHEET, label: 'Academic Marksheet' },
                { cat: DocumentCategory.INCOME_CERTIFICATE, label: 'Income Certificate' },
                { cat: DocumentCategory.IDENTITY_DOCUMENT, label: 'National ID / Aadhaar' },
              ].map((doc) => {
                const isSelected = requiredDocs.includes(doc.cat);
                return (
                  <button
                    key={doc.cat}
                    type="button"
                    onClick={() => handleToggleDoc(doc.cat)}
                    className={`p-2 rounded-lg border text-xs text-left font-medium transition-colors flex items-center gap-2 ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 ${
                        isSelected ? 'text-indigo-600' : 'text-slate-300'
                      }`}
                    />
                    {doc.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <DialogFooter className="border-t pt-3">
          <Button variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={handleSave}
            disabled={createMutation.isPending || updateMutation.isPending || !code || !name}
            className="bg-indigo-600 hover:bg-indigo-700 text-white"
          >
            {createMutation.isPending || updateMutation.isPending
              ? 'Saving...'
              : isEditing
              ? 'Save Changes & Increment Version'
              : 'Publish Scholarship'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
