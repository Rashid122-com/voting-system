const multer = require("multer");

// Security checklist section 8: validate MIME type AND extension on the
// server, cap file size, and never trust the client's original filename.
const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];
const ALLOWED_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB for images, per checklist default

const storage = multer.memoryStorage();

function fileFilter(req, file, cb) {
  const ext = file.originalname ? file.originalname.toLowerCase().slice(file.originalname.lastIndexOf(".")) : "";
  const mimeOk = ALLOWED_MIME_TYPES.includes(file.mimetype);
  const extOk = ALLOWED_EXTENSIONS.includes(ext);

  if (!mimeOk || !extOk) {
    const err = new Error("Only JPEG, PNG, or WEBP images are allowed.");
    err.status = 400;
    return cb(err);
  }
  cb(null, true);
}

const upload = multer({ storage, fileFilter, limits: { fileSize: MAX_FILE_SIZE } });

// Wraps multer so its own errors (wrong type, file too large) flow into the
// app's centralized error handler with a clean 4xx response, instead of an
// unhandled MulterError reaching the client as a raw 500.
function uploadCandidatePhoto(req, res, next) {
  upload.single("photo")(req, res, (err) => {
    if (err) {
      err.status = err.status || 400;
      if (err.code === "LIMIT_FILE_SIZE") err.message = "Photo must be 5MB or smaller.";
      return next(err);
    }
    next();
  });
}

module.exports = { uploadCandidatePhoto };
