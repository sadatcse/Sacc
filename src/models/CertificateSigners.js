import mongoose from 'mongoose';

// Who signs a committee year's student executive certificates (Dashboard → Certificates → Signed by).
// Chosen by an admin: 1–4 people from Executives, in print order, each with the role printed under the name.
// No document (or an empty list) for a year → the year's top 3 faculty advisors by committee order sign.
const SignerChoiceSchema = new mongoose.Schema(
  {
    executive: { type: mongoose.Schema.Types.ObjectId, ref: 'Executive', required: true }, // name, designation, signature come from here
    role: { type: String, trim: true, default: '' }, // printed under the name; empty → their committee role that year
  },
  { _id: false }
);

const CertificateSignersSchema = new mongoose.Schema(
  {
    year: { type: Number, required: true, unique: true },
    signers: { type: [SignerChoiceSchema], default: [] },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export default mongoose.models.CertificateSigners || mongoose.model('CertificateSigners', CertificateSignersSchema);
