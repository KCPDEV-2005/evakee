import 'dotenv/config';
import mongoose from 'mongoose';
import { cleanup, exclusive } from '../utils/storage.js';

const args = process.argv.slice(2);
if (args.some(arg => !['--delete', '--db=k95_portfolio'].includes(arg))) throw new Error('Unknown option');
const dbName = args.includes('--db=k95_portfolio') ? 'k95_portfolio' : undefined;
try {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/k95_portfolio',
    { dbName, autoIndex: false, autoCreate: false });
  if (args.includes('--delete')) await exclusive(() => cleanup(true));
  else await cleanup(false);
} finally {
  await mongoose.disconnect();
}