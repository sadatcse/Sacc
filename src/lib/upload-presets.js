// Size / quality range for photos uploaded to a folder. Used twice: in the browser before upload
// (src/components/forms/ImageField.jsx) and again on the server (src/server/services/upload.service.js), so a
// photo stays small even on servers without sharp. Quality starts at `maxQuality` and steps down (never below
// `minQuality`) until the file is at most `maxBytes`.
//   executives → https://sacc.southasiauni.ac.bd/executives photos (cards + profile pages)
export const UPLOAD_PRESETS = {
  executives: { maxEdge: 800, maxQuality: 85, minQuality: 60, maxBytes: 250 * 1024 },
};

export const uploadPreset = (folder) => UPLOAD_PRESETS[folder] || null;
