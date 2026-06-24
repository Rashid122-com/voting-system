const express = require("express");
const { isAuthenticated } = require("../middleware/auth");
const { uploadCandidatePhoto: handleUpload } = require("../middleware/upload");
const { uploadCandidatePhoto: uploadController } = require("../controllers/uploadController");
const { uploadLimiter } = require("../middleware/rateLimiter");

const router = express.Router();

// Separate from the nomination endpoint on purpose: upload the photo first,
// get back a URL, then submit that URL with the rest of the nomination
// (manifesto, position) as plain JSON. Keeps multipart parsing isolated to
// this one route instead of every nomination write needing to handle it.
router.post("/uploads/candidate-photo", isAuthenticated, uploadLimiter, handleUpload, uploadController);

module.exports = router;
