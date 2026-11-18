import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import path from 'node:path';
import dns from 'node:dns';
import { UserRole } from '@certischolar/shared';

// Use public DNS servers to reliably resolve MongoDB SRV records on Windows
try {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch (_e) {}

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });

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
  const documentsCollection = db.collection('documents');

  try {
    const indexes = await documentsCollection.indexes();
    if (indexes.some((idx) => idx.name === 'documentId_1')) {
      await documentsCollection.dropIndex('documentId_1');
      console.log('[Seed] Dropped obsolete index documentId_1 from documents collection.');
    }
  } catch (_e) {
    // Ignore index error if collection doesn't exist yet
  }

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

  // Seed verified documents, M4 extractions, M6 academic calculations and M7 verifications for Aarav Sharma
  const studentUser = await usersCollection.findOne({ email: 'student@certischolar.com' });
  if (studentUser) {
    const studentId = studentUser._id;
    const documentsCollection = db.collection('documents');
    const extractionsCollection = db.collection('extractionresults');
    const academicCalcsCollection = db.collection('academiccalculations');
    const verificationsCollection = db.collection('verificationresults');

    // 1. Marksheet Document
    let marksheetDoc: any = await documentsCollection.findOne({
      owner: studentId,
      detectedCategory: 'academic_marksheet',
    });
    if (!marksheetDoc) {
      const docInsert = await documentsCollection.insertOne({
        owner: studentId,
        publicId: 'seed_marksheet_aarav_sharma',
        originalFilename: 'CBSE_Class_XII_Marksheet_Aarav_Sharma.pdf',
        mimeType: 'application/pdf',
        fileSizeBytes: 245000,
        storageKey: 'storage/documents/seed_marksheet.pdf',
        storageProvider: 'local',
        documentType: 'marksheet',
        detectedCategory: 'academic_marksheet',
        extractionProfileId: 'profile_marksheet_standard_v1',
        status: 'extracted',
        checksum: 'e34df3cb6126f52bcdb7d5bfcbf8818f455750e42278e8c10d476a56e44878f2',
        scanResult: { result: 'clean', scannedAt: new Date(), provider: 'mock-scanner' },
        description: 'CBSE Class XII Qualifying Marksheet (Physics, Chemistry, Math)',
        processingHistory: [
          { status: 'UPLOADED', timestamp: new Date(), actor: 'student', details: 'Document uploaded' },
          { status: 'SCANNED', timestamp: new Date(), actor: 'system', details: 'Antivirus scan passed' },
          { status: 'OCR_COMPLETED', timestamp: new Date(), actor: 'system', details: 'Spatial OCR completed' },
          { status: 'CLASSIFIED', timestamp: new Date(), actor: 'system', details: 'Classified as academic_marksheet' },
          { status: 'EXTRACTED', timestamp: new Date(), actor: 'system', details: 'Extraction profile applied' },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      marksheetDoc = { _id: docInsert.insertedId } as any;
    }

    // Marksheet Extraction & Calculation
    await extractionsCollection.updateOne(
      { documentId: marksheetDoc._id },
      {
        $set: {
          documentId: marksheetDoc._id,
          profileId: 'profile_marksheet_standard_v1',
          extractedAt: new Date(),
          status: 'completed',
          fields: [
            { fieldName: 'student_name', value: 'Aarav Sharma', confidence: 0.98, isReviewed: true },
            { fieldName: 'roll_number', value: 'CBSE-2024-884920', confidence: 0.99, isReviewed: true },
            { fieldName: 'institution_name', value: 'Delhi Public School R.K. Puram', confidence: 0.95 },
            { fieldName: 'percentage', value: '84.5', confidence: 0.99, isReviewed: true },
            { fieldName: 'marks_percentage', value: '84.5', confidence: 0.99, isReviewed: true },
            { fieldName: 'total_marks_obtained', value: '422.5', confidence: 0.99 },
            { fieldName: 'maximum_marks', value: '500', confidence: 0.99 },
          ],
          updatedAt: new Date(),
        },
      },
      { upsert: true }
    );

    await academicCalcsCollection.updateOne(
      { studentId },
      {
        $set: {
          studentId,
          documentId: marksheetDoc._id,
          publicDocumentId: 'seed_marksheet_aarav_sharma',
          subjectMarks: [
            { subjectName: 'Mathematics', maximumMarks: 100, obtainedMarks: 88, gradePoint: 9.0, credits: 4 },
            { subjectName: 'Physics', maximumMarks: 100, obtainedMarks: 85, gradePoint: 9.0, credits: 4 },
            { subjectName: 'Chemistry', maximumMarks: 100, obtainedMarks: 82, gradePoint: 8.5, credits: 4 },
            { subjectName: 'English Core', maximumMarks: 100, obtainedMarks: 84, gradePoint: 8.5, credits: 3 },
            { subjectName: 'Computer Science', maximumMarks: 100, obtainedMarks: 83.5, gradePoint: 8.5, credits: 4 },
          ],
          calculatedValues: {
            totalMarksObtained: 422.5,
            totalMaximumMarks: 500,
            calculatedPercentage: 84.5,
            declaredPercentage: 84.5,
            sgpa: 8.71,
            cgpa: 8.71,
            isPassed: true,
          },
          discrepancyFlags: [],
          overallStatus: 'passed',
          calculatedAt: new Date(),
          updatedAt: new Date(),
        },
      },
      { upsert: true }
    );

    // 2. Income Certificate Document
    let incomeDoc: any = await documentsCollection.findOne({
      owner: studentId,
      detectedCategory: 'income_certificate',
    });
    if (!incomeDoc) {
      const docInsert = await documentsCollection.insertOne({
        owner: studentId,
        publicId: 'seed_income_cert_aarav_sharma',
        originalFilename: 'Tahsildar_Income_Certificate_Aarav_Sharma.pdf',
        mimeType: 'application/pdf',
        fileSizeBytes: 182000,
        storageKey: 'storage/documents/seed_income.pdf',
        storageProvider: 'local',
        documentType: 'income_certificate',
        detectedCategory: 'income_certificate',
        extractionProfileId: 'profile_income_certificate_v1',
        status: 'extracted',
        checksum: '42fa91215b9360917d808cd95e9951c1208341d71af671b0a8d9cb6599a5660c',
        scanResult: { result: 'clean', scannedAt: new Date(), provider: 'mock-scanner' },
        description: 'Official Tahsildar Annual Family Income Certificate',
        processingHistory: [
          { status: 'UPLOADED', timestamp: new Date(), actor: 'student', details: 'Document uploaded' },
          { status: 'SCANNED', timestamp: new Date(), actor: 'system', details: 'Antivirus scan passed' },
          { status: 'EXTRACTED', timestamp: new Date(), actor: 'system', details: 'Extraction profile applied' },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      incomeDoc = { _id: docInsert.insertedId } as any;
    }

    await extractionsCollection.updateOne(
      { documentId: incomeDoc._id },
      {
        $set: {
          documentId: incomeDoc._id,
          profileId: 'profile_income_certificate_v1',
          extractedAt: new Date(),
          status: 'completed',
          fields: [
            { fieldName: 'beneficiary_name', value: 'Aarav Sharma', confidence: 0.98 },
            { fieldName: 'annual_income', value: '120000', confidence: 0.99, isReviewed: true },
            { fieldName: 'annualincome', value: '120000', confidence: 0.99 },
            { fieldName: 'issuing_officer', value: 'Tahsildar, Central Delhi', confidence: 0.96 },
            { fieldName: 'certificate_number', value: 'REV-DEL-2024-99120', confidence: 0.99 },
          ],
          updatedAt: new Date(),
        },
      },
      { upsert: true }
    );

    await verificationsCollection.updateOne(
      { documentId: incomeDoc._id },
      {
        $set: {
          documentId: incomeDoc._id,
          targetAuthority: 'State Revenue Department Tahsildar Registry',
          status: 'VERIFIED',
          authenticityConfirmed: true,
          confidenceScore: 1.0,
          verifiedAt: new Date(),
          auditLogId: 'audit_seed_inc_001',
          updatedAt: new Date(),
        },
      },
      { upsert: true }
    );

    // 3. Identity Document (Aadhaar)
    let identityDoc: any = await documentsCollection.findOne({
      owner: studentId,
      detectedCategory: 'identity_document',
    });
    if (!identityDoc) {
      const docInsert = await documentsCollection.insertOne({
        owner: studentId,
        publicId: 'seed_identity_aarav_sharma',
        originalFilename: 'UIDAI_Aadhaar_Card_Aarav_Sharma.pdf',
        mimeType: 'application/pdf',
        fileSizeBytes: 154000,
        storageKey: 'storage/documents/seed_identity.pdf',
        storageProvider: 'local',
        documentType: 'identity',
        detectedCategory: 'identity_document',
        extractionProfileId: 'profile_identity_aadhaar_v1',
        status: 'extracted',
        checksum: '5d5bbd265f0391f08e7b8b32228690d2547e39d7d6163931490b7f8a9a3d3c48',
        scanResult: { result: 'clean', scannedAt: new Date(), provider: 'mock-scanner' },
        description: 'Government Identity Proof - UIDAI Aadhaar',
        processingHistory: [
          { status: 'UPLOADED', timestamp: new Date(), actor: 'student', details: 'Document uploaded' },
          { status: 'SCANNED', timestamp: new Date(), actor: 'system', details: 'Antivirus scan passed' },
          { status: 'EXTRACTED', timestamp: new Date(), actor: 'system', details: 'Extraction profile applied' },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      identityDoc = { _id: docInsert.insertedId } as any;
    }

    await extractionsCollection.updateOne(
      { documentId: identityDoc._id },
      {
        $set: {
          documentId: identityDoc._id,
          profileId: 'profile_identity_aadhaar_v1',
          extractedAt: new Date(),
          status: 'completed',
          fields: [
            { fieldName: 'full_name', value: 'Aarav Sharma', confidence: 0.99 },
            { fieldName: 'aadhaar_number', value: 'XXXX-XXXX-9182', confidence: 0.99 },
          ],
          updatedAt: new Date(),
        },
      },
      { upsert: true }
    );

    await verificationsCollection.updateOne(
      { documentId: identityDoc._id },
      {
        $set: {
          documentId: identityDoc._id,
          targetAuthority: 'DigiLocker NAD (National Academic Depository)',
          status: 'VERIFIED',
          authenticityConfirmed: true,
          confidenceScore: 1.0,
          verifiedAt: new Date(),
          auditLogId: 'audit_seed_id_001',
          updatedAt: new Date(),
        },
      },
      { upsert: true }
    );

    console.log('[Seed] Seeded verified student credentials for Aarav Sharma (84.5% Marks, ₹1,20,000 Income, Verified Identity)');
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

  // Seed sample institutional invitations for demonstration and evaluation
  const invitationsCollection = db.collection('invitations');
  const adminUser = await usersCollection.findOne({ email: 'admin@certischolar.com' });
  const sampleInvitations = [
    {
      code: 'INV-VO-CBSE2026',
      role: UserRole.VERIFICATION_OFFICER,
      department: 'CBSE Examination Records Verification Cell',
      createdBy: adminUser?._id,
      createdByName: 'admin@certischolar.com',
      expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      maxUses: 100,
      useCount: 0,
      isUsed: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      code: 'INV-SO-STATE2026',
      role: UserRole.SCHOLARSHIP_OFFICER,
      department: 'State Higher Education Scholarship Board',
      createdBy: adminUser?._id,
      createdByName: 'admin@certischolar.com',
      expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      maxUses: 100,
      useCount: 0,
      isUsed: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      code: 'INV-AD-SUPER2026',
      role: UserRole.ADMIN,
      department: 'CertiScholar Platform Operations',
      createdBy: adminUser?._id,
      createdByName: 'admin@certischolar.com',
      expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      maxUses: 50,
      useCount: 0,
      isUsed: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  for (const inv of sampleInvitations) {
    await invitationsCollection.updateOne(
      { code: inv.code },
      { $set: inv },
      { upsert: true }
    );
    console.log(`[Seed] Provisioned sample invitation: ${inv.code} (${inv.role} - ${inv.department})`);
  }

  console.log('\n=============================================');
  console.log('CertiScholar Test Credentials Ready:');
  console.log('1. Student:              student@certischolar.com     / Student@123');
  console.log('2. Verification Officer: officer@certischolar.com     / Officer@123');
  console.log('3. Scholarship Officer:  scholarship@certischolar.com / Scholarship@123');
  console.log('4. Administrator:        admin@certischolar.com       / Admin@123');
  console.log('---------------------------------------------');
  console.log('Sample Officer Invite Codes (Demo Evaluation):');
  console.log('• Verification Officer:  INV-VO-CBSE2026');
  console.log('• Scholarship Officer:   INV-SO-STATE2026');
  console.log('• Administrator Invite:  INV-AD-SUPER2026');
  console.log('=============================================\n');

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('[Seed] Error:', err);
  process.exit(1);
});
