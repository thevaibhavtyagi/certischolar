import mongoose from 'mongoose';

async function check() {
  await mongoose.connect('mongodb://localhost:27017/certischolar');
  if (!mongoose.connection.db) {
    throw new Error('Database connection not established');
  }
  const db = mongoose.connection.db;
  const collections = await db.listCollections().toArray();
  console.log('\n--- MongoDB Database "certischolar" Status ---');
  for (const c of collections) {
    const count = await db.collection(c.name).countDocuments();
    console.log(` • Collection: ${c.name.padEnd(25)} Count: ${count}`);
  }
  await mongoose.disconnect();
}

check().catch(console.error);
