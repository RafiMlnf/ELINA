const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { UPLOADS_ROOT } = require('../utils/helpers');

const MAX_MB = Number(process.env.MAX_UPLOAD_SIZE_MB || 5);
const ALLOWED_EXT = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp', '.pdf', '.doc', '.docx']);

function createUploader(folder) {
  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, path.join(UPLOADS_ROOT, folder));
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const uid = crypto.randomBytes(6).toString('hex');
      cb(null, `${uid}_${Date.now()}${ext}`);
    },
  });

  return multer({
    storage,
    limits: { fileSize: MAX_MB * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      if (!ALLOWED_EXT.has(ext)) {
        return cb(new Error(`Format file ${ext} tidak diizinkan.`));
      }
      cb(null, true);
    },
  });
}

module.exports = { createUploader };
