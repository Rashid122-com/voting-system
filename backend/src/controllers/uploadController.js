const path = require("path");
const fs = require("fs/promises");
const crypto = require("crypto");
const { isConfigured: isCloudinaryConfigured, uploadBuffer } = require("../config/cloudinary");

async function uploadCandidatePhoto(req, res, next) {
  try {
    if (!req.file || !req.file.buffer) {
      const err = new Error("No photo file provided.");
      err.status = 400;
      throw err;
    }

    if (isCloudinaryConfigured) {
      const publicId = crypto.randomUUID();
      const result = await uploadBuffer(req.file.buffer, publicId);
      return res.status(201).json({ photoUrl: result.secure_url });
    }

    // Local fallback for development only.
    const ext = path.extname(req.file.originalname).toLowerCase();
    const filename = `${crypto.randomUUID()}${ext}`;
    const uploadDir = path.join(__dirname, "../../uploads/candidate-photos");
    await fs.mkdir(uploadDir, { recursive: true });
    await fs.writeFile(path.join(uploadDir, filename), req.file.buffer);

    const photoUrl = `${req.protocol}://${req.get("host")}/uploads/candidate-photos/${filename}`;
    res.status(201).json({ photoUrl });
  } catch (err) {
    next(err);
  }
}

module.exports = { uploadCandidatePhoto };
