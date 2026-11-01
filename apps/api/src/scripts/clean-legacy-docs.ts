import mongoose from 'mongoose';

async function cleanLegacy() {
  await mongoose.connect('mongodb://localhost:27017/certischolar');
  const db = mongoose.connection.db;
  if (!db) throw new Error('Database not connected');

  // Find documents created before Nov 1, 2026 or without valid status
  const staleDocs = await db.collection('documents').find({
    $or: [
      { createdAt: { $lt: new Date('2026-11-01T00:00:00Z') } },
      { status: 'uploaded' },
      { status: 'scan_failed' },
    ],
  }).toArray();

  console.log(`Found ${staleDocs.length} stale/failed legacy documents:`);
  for (const doc of staleDocs) {
    console.log(` - Deleting: ${doc.originalFilename || doc.filename} (ID: ${doc._id}, Status: ${doc.status})`);
    await db.collection('documents').deleteOne({ _id: doc._id });
  }

  const remaining = await db.collection('documents').countDocuments();
  console.log(`\nRemaining active documents in database: ${remaining}`);
  await mongoose.disconnect();
}

cleanLegacy().catch(console.error);
