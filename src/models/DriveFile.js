import mongoose from 'mongoose';

// A Google Drive file the site may show (/api/drive/file/<fileId>). Only registered files are served, so the route
// can't be used to fetch arbitrary Drive files through this server.
//   owned: true  → uploaded by the site into its own Drive folder (read with the connected account)
//   owned: false → added from a share link ("Anyone with the link" files, read without signing in)
const DriveFileSchema = new mongoose.Schema(
  {
    fileId: { type: String, required: true, unique: true, trim: true },
    resourceKey: { type: String, trim: true, default: '' },
    owned: { type: Boolean, default: false },
    public: { type: Boolean, default: true }, // shared "Anyone with the link" (Google's video player needs it)
    kind: { type: String, enum: ['image', 'video', 'document'], required: true }, // document = PDF (e.g. the constitution)
    name: { type: String, trim: true, default: '' },
    mimeType: { type: String, trim: true, default: '' },
    size: { type: Number, default: 0 },
    width: { type: Number },
    height: { type: Number },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export default mongoose.models.DriveFile || mongoose.model('DriveFile', DriveFileSchema);
