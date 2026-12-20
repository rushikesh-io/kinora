import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { v2 as cloudinary } from 'cloudinary';

export const UPLOAD_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../uploads');

const cloudinaryEnabled = () =>
  Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);

// Profile photos: the saved file extension comes from this list, never from the uploaded file name.
export const IMAGE_EXTENSIONS = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

/**
 * Stores an uploaded file on Cloudinary (if configured) or local disk, and returns its public URL.
 * `avatar` crops the picture to a 400×400 square around the face (Cloudinary only).
 */
export async function storeFile(file, req, { avatar = false } = {}) {
  if (cloudinaryEnabled()) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });
    return new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          avatar
            ? {
                resource_type: 'image',
                folder: 'kinora/avatars',
                transformation: [{ width: 400, height: 400, crop: 'fill', gravity: 'auto:face' }],
              }
            : { resource_type: 'auto', folder: 'kinora' },
          (err, result) => (err ? reject(err) : resolve(result.secure_url))
        )
        .end(file.buffer);
    });
  }

  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  const ext = IMAGE_EXTENSIONS[file.mimetype] || path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '');
  const name = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  await fs.writeFile(path.join(UPLOAD_DIR, name), file.buffer);
  return `${req.protocol}://${req.get('host')}/uploads/${name}`;
}
