import mongoose from 'mongoose';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/climate-risk';

export async function connectDB() {
  try {
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log('✅ MongoDB connected:', MONGODB_URI.replace(/\/\/.*@/, '//***@'));
  } catch (err) {
    console.warn('⚠️  MongoDB unavailable — running in memory-only mode.');
    console.warn('   Install MongoDB or set MONGODB_URI in server/.env');
  }
}
