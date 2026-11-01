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

  console.log('\n=============================================');
  console.log('✅ CertiScholar Test Credentials Ready:');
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
