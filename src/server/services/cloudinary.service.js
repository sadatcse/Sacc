// Cloudinary image storage. Turned on by CLOUDINARY_URL in .env (cloudinary://<api_key>:<api_secret>@<cloud_name>):
// every "This website" photo upload (upload.service.js → storeImage) is then saved in Cloudinary instead of the
// server's uploads folder, and the page stores the https://res.cloudinary.com/… address.
// The SDK is loaded lazily so the site still runs where the package / variable is missing.

let clientPromise;
async function client() {
  if (!clientPromise) {
    clientPromise = import('cloudinary').then(({ v2 }) => {
      v2.config({ secure: true }); // reads CLOUDINARY_URL from the environment
      return v2;
    });
  }
  return clientPromise;
}

export const cloudinaryEnabled = () => /^cloudinary:\/\/[^:]+:[^@]+@.+/.test(process.env.CLOUDINARY_URL || '');

// Root folder in the Cloudinary media library (optional CLOUDINARY_FOLDER, default "usacc")
const rootFolder = () => (process.env.CLOUDINARY_FOLDER || 'usacc').replace(/^\/+|\/+$/g, '');

// Image bytes → { url, publicId, width, height, size }
export async function uploadImageBuffer(buffer, { folder = 'general' } = {}) {
  const cloudinary = await client();
  const result = await new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: `${rootFolder()}/${folder}`, resource_type: 'image', unique_filename: true, overwrite: false },
      (error, res) => (error ? reject(error) : resolve(res))
    );
    stream.end(buffer);
  });
  return { url: result.secure_url, publicId: result.public_id, width: result.width, height: result.height, size: result.bytes };
}

// Remove an uploaded image by its public id (best effort)
export async function deleteImage(publicId) {
  if (!publicId) return false;
  const cloudinary = await client();
  const res = await cloudinary.uploader.destroy(publicId, { resource_type: 'image' }).catch(() => null);
  return res?.result === 'ok';
}
