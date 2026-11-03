import mongoose from 'mongoose';

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/certischolar';

export async function seedScholarships() {
  console.log(`[Seed Scholarships] Connecting to MongoDB: ${MONGO_URI}`);
  await mongoose.connect(MONGO_URI);
  console.log('[Seed Scholarships] Connected successfully.');

  const db = mongoose.connection.db;
  if (!db) {
    throw new Error('Database connection failed');
  }

  const scholarshipsCollection = db.collection('scholarships');
  const scholarshipsToSeed = [
    {
      code: 'MERIT-MEANS-2026',
      name: 'Merit-cum-Means National Scholarship',
      description:
        'National fellowship for academically outstanding undergraduate students from economically disadvantaged families.',
      fundingOrganization: 'Ministry of Education & Social Justice',
      category: 'Merit-cum-Means',
      grantAmount: 75000,
      academicYear: '2026-2027',
      applicationStartDate: new Date('2026-01-01'),
      applicationEndDate: new Date('2026-12-31'),
      maxRecipients: 150,
      currentAwardedCount: 12,
      isActive: true,
      rulesVersion: 1,
      criteria: [
        {
          criterionId: 'crit_academic_pct',
          category: 'academic',
          name: 'Minimum Academic Marks Percentage',
          description: 'Candidate must have secured at least 75% in qualifying marksheet',
          fieldPath: 'academic.percentage',
          operator: 'GTE',
          targetValue: 75,
          isMandatory: true,
          weight: 40,
        },
        {
          criterionId: 'crit_annual_income',
          category: 'financial',
          name: 'Annual Family Income Ceiling',
          description: 'Total family annual income must not exceed ₹2,50,000 INR',
          fieldPath: 'financial.annualIncome',
          operator: 'LTE',
          targetValue: 250000,
          isMandatory: true,
          weight: 40,
        },
        {
          criterionId: 'crit_passed_all',
          category: 'academic',
          name: 'All Subjects Cleared',
          description: 'Candidate must have cleared all examination subjects without arrears',
          fieldPath: 'academic.isPassed',
          operator: 'BOOLEAN_TRUE',
          targetValue: true,
          isMandatory: true,
          weight: 20,
        },
      ],
      requiredDocumentCategories: ['academic_marksheet', 'income_certificate'],
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      code: 'TECH-EXCEL-2026',
      name: 'National Technical Excellence Fellowship',
      description:
        'Prestigious award supporting top-decile engineering and technology candidates based purely on verified academic merit.',
      fundingOrganization: 'National Science & Technology Foundation',
      category: 'Merit',
      grantAmount: 120000,
      academicYear: '2026-2027',
      applicationStartDate: new Date('2026-01-01'),
      applicationEndDate: new Date('2026-12-31'),
      maxRecipients: 50,
      currentAwardedCount: 8,
      isActive: true,
      rulesVersion: 1,
      criteria: [
        {
          criterionId: 'crit_high_merit_pct',
          category: 'academic',
          name: 'Honours Academic Percentage',
          description: 'Candidate must possess 85% or above in qualifying examination',
          fieldPath: 'academic.percentage',
          operator: 'GTE',
          targetValue: 85,
          isMandatory: true,
          weight: 50,
        },
        {
          criterionId: 'crit_sgpa_cutoff',
          category: 'academic',
          name: 'Minimum SGPA Threshold',
          description: 'Candidate semester grade point average must be at least 8.5',
          fieldPath: 'academic.sgpa',
          operator: 'GTE',
          targetValue: 8.5,
          isMandatory: false,
          weight: 30,
        },
        {
          criterionId: 'crit_cleared_all',
          category: 'academic',
          name: 'Exam Cleared Successfully',
          description: 'Passed all enrolled courses in current academic session',
          fieldPath: 'academic.isPassed',
          operator: 'BOOLEAN_TRUE',
          targetValue: true,
          isMandatory: true,
          weight: 20,
        },
      ],
      requiredDocumentCategories: ['academic_marksheet'],
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      code: 'OPPORTUNITY-GRANT-2026',
      name: 'Higher Education Opportunity & Inclusion Grant',
      description:
        'Affirmative action grant supporting reserved category and minority students pursuing higher education degrees.',
      fundingOrganization: 'Directorate of Social Welfare & Empowerment',
      category: 'Special Category',
      grantAmount: 50000,
      academicYear: '2026-2027',
      applicationStartDate: new Date('2026-01-01'),
      applicationEndDate: new Date('2026-12-31'),
      maxRecipients: 300,
      currentAwardedCount: 45,
      isActive: true,
      rulesVersion: 1,
      criteria: [
        {
          criterionId: 'crit_social_category',
          category: 'demographic',
          name: 'Eligible Social Category',
          description: 'Belongs to SC, ST, OBC, or EWS category',
          fieldPath: 'demographic.category',
          operator: 'IN',
          targetValue: ['SC', 'ST', 'OBC', 'EWS'],
          isMandatory: true,
          weight: 40,
        },
        {
          criterionId: 'crit_income_limit',
          category: 'financial',
          name: 'Family Income Upper Limit',
          description: 'Annual family income not exceeding ₹3,50,000 INR',
          fieldPath: 'financial.annualIncome',
          operator: 'LTE',
          targetValue: 350000,
          isMandatory: true,
          weight: 30,
        },
        {
          criterionId: 'crit_min_qualifying_marks',
          category: 'academic',
          name: 'Qualifying Examination Marks',
          description: 'Minimum 60% aggregate score in previous examination',
          fieldPath: 'academic.percentage',
          operator: 'GTE',
          targetValue: 60,
          isMandatory: true,
          weight: 30,
        },
      ],
      requiredDocumentCategories: ['academic_marksheet', 'income_certificate', 'identity_document'],
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  for (const s of scholarshipsToSeed) {
    const existing = await scholarshipsCollection.findOne({ code: s.code });
    if (!existing) {
      await scholarshipsCollection.insertOne(s);
      console.log(`[Seed Scholarships] Created scholarship: ${s.code} - ${s.name}`);
    } else {
      console.log(`[Seed Scholarships] Scholarship already exists: ${s.code}`);
    }
  }

  await mongoose.disconnect();
}

if (process.argv[1]?.includes('seed-scholarships')) {
  seedScholarships().catch((err) => {
    console.error('[Seed Scholarships] Error:', err);
    process.exit(1);
  });
}
