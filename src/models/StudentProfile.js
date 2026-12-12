import mongoose from 'mongoose';
import { formatStudentId } from '../lib/student-id.js';
import { LinksSchema } from './shared.js';

// One per user with role 'student'
const StudentProfileSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    studentId: { type: String, set: formatStudentId, trim: true, default: '', maxlength: 40 },
    department: { type: String, trim: true, default: 'Computer Science & Engineering', maxlength: 120 },
    batch: { type: String, trim: true, default: '', maxlength: 40 },
    shift: { type: String, enum: ['day', 'evening', ''], default: '' }, // Day / Evening program
    personalEmail: { type: String, trim: true, lowercase: true, default: '', maxlength: 160 }, // contact email (the login email is on User)
    // No longer on the profile form (replaced by shift / email); kept so older saved values aren't lost
    semester: { type: String, trim: true, default: '', maxlength: 40 },
    section: { type: String, trim: true, default: '', maxlength: 20 },
    photo: { type: String, trim: true, default: '' },
    bio: { type: String, trim: true, default: '', maxlength: 1000 },
    skills: { type: [String], default: [] },
    links: { type: LinksSchema, default: () => ({}) },
  },
  { timestamps: true }
);

export default mongoose.models.StudentProfile || mongoose.model('StudentProfile', StudentProfileSchema);
