const cloudinary = require("cloudinary").v2;

const isConfigured = Boolean(
  process.env.CLOUDINARY_CLOUD_NAME &&
  process.env.CLOUDINARY_API_KEY &&
  process.env.CLOUDINARY_API_SECRET
);

if (isConfigured) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}

function uploadBuffer(buffer, publicId) {
  return new Promise((resolve, reject) => {
    if (!isConfigured) {
      return reject(new Error("Cloudinary is not configured."));
    }

    const uploadStream = cloudinary.uploader.upload_stream(
      {
        public_id: publicId,
        folder: "voting_app/candidate_photos",
        resource_type: "image",
        overwrite: true,
        format: "auto",
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );

    const streamifier = require("streamifier");
    streamifier.createReadStream(buffer).pipe(uploadStream);
  });
}

module.exports = { isConfigured, uploadBuffer };
