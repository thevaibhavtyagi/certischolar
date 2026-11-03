import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { UserRole } from '@certischolar/shared';

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/certischolar';

async function seed() {
  console.log(`[Seed] Connecting to MongoDB: ${MONGO_URI}`);
  await mongoose.connect(MONGO_URI);
  console.log('[Seed] Connected successfully.');

  const db = mongoose.connection.db;
  if (!db) {
    throw new Error('Database connection failed');
  }

  const usersCollection = db.collection('users');

  // Clean up legacy or malformed records
  await db.collection('scholarships').deleteMany({
    $or: [
      { grantAmount: { $exists: false } },
      { grantAmount: null },
      { fundingOrganization: { $exists: false } },
    ],
  });

  const usersToSeed = [
    {
      email: 'student@certischolar.com',
      passwordPlain: 'Student@123',
      firstName: 'Aarav',
      lastName: 'Sharma',
      role: UserRole.STUDENT,
    },
    {
      email: 'officer@certischolar.com',
      passwordPlain: 'Officer@123',
      firstName: 'Vikram',
      lastName: 'Mehta',
      role: UserRole.VERIFICATION_OFFICER,
    },
    {
      email: 'scholarship@certischolar.com',
      passwordPlain: 'Scholarship@123',
      firstName: 'Ananya',
      lastName: 'Deshmukh',
      role: UserRole.SCHOLARSHIP_OFFICER,
    },
    {
      email: 'admin@certischolar.com',
      passwordPlain: 'Admin@123',
      firstName: 'CertiScholar',
      lastName: 'Admin',
      role: UserRole.ADMIN,
    },
  ];

  for (const user of usersToSeed) {
    const existing = await usersCollection.findOne({ email: user.email.toLowerCase() });
    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(user.passwordPlain, salt);

    if (existing) {
      await usersCollection.updateOne(
        { _id: existing._id },
        {
          $set: {
            passwordHash,
            firstName: user.firstName,
            lastName: user.lastName,
            role: user.role,
            isActive: true,
            updatedAt: new Date(),
          },
        }
      );
      console.log(`[Seed] Updated user: ${user.email} (${user.role})`);
    } else {
      await usersCollection.insertOne({
        email: user.email.toLowerCase(),
        passwordHash,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      console.log(`[Seed] Created user: ${user.email} (${user.role})`);
    }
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
          description: 'Candidate SGPA must be at least 8.5 on a 10-point scale',
          fieldPath: 'academic.sgpa',
          operator: 'GTE',
          targetValue: 8.5,
          isMandatory: false,
          weight: 30,
        },
        {
          criterionId: 'crit_tech_passed',
          category: 'academic',
          name: 'Pass Standing Verified',
          description: 'Candidate must have verified pass standing',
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
        'Need-based financial aid grant designed to cover tuition and learning equipment for low-income background scholars.',
      fundingOrganization: 'State Department of Higher Education',
      category: 'Need-based',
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
          criterionId: 'crit_low_income_cap',
          category: 'financial',
          name: 'Low Income Cap',
          description: 'Annual family income must be under ₹1,80,000 INR',
          fieldPath: 'financial.annualIncome',
          operator: 'LTE',
          targetValue: 180000,
          isMandatory: true,
          weight: 60,
        },
        {
          criterionId: 'crit_minimum_passing_pct',
          category: 'academic',
          name: 'Minimum Passing Threshold',
          description: 'Must have secured at least 55% marks in qualifying examination',
          fieldPath: 'academic.percentage',
          operator: 'GTE',
          targetValue: 55,
          isMandatory: true,
          weight: 40,
        },
      ],
      requiredDocumentCategories: ['income_certificate'],
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  for (const s of scholarshipsToSeed) {
    const existing = await scholarshipsCollection.findOne({ code: s.code });
    if (existing) {
      await scholarshipsCollection.updateOne(
        { _id: existing._id },
        {
          $set: {
            name: s.name,
            description: s.description,
            fundingOrganization: s.fundingOrganization,
            category: s.category,
            grantAmount: s.grantAmount,
            academicYear: s.academicYear,
            maxRecipients: s.maxRecipients,
            isActive: s.isActive,
            criteria: s.criteria,
            requiredDocumentCategories: s.requiredDocumentCategories,
            updatedAt: new Date(),
          },
        }
      );
      console.log(`[Seed] Updated scholarship: ${s.code} - ${s.name}`);
    } else {
      await scholarshipsCollection.insertOne(s);
      console.log(`[Seed] Created scholarship: ${s.code} - ${s.name}`);
    }
  }

  console.log('\n=============================================');
  console.log('CertiScholar Test Credentials Ready:');
  console.log('1. Student:              student@certischolar.com     / Student@123');
  console.log('2. Verification Officer: officer@certischolar.com     / Officer@123');
  console.log('3. Scholarship Officer:  scholarship@certischolar.com / Scholarship@123');
  console.log('4. Administrator:        admin@certischolar.com       / Admin@123');
  console.log('=============================================\n');

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('[Seed] Error:', err);
  process.exit(1);
});
