const express = require("express");
const voteController = require("../controllers/voteController");
const { isAuthenticated } = require("../middleware/auth");
const { validate } = require("../middleware/validate");
const { voteLimiter } = require("../middleware/rateLimiter");
const { castVoteSchema } = require("../validators/voteValidators");

const router = express.Router();

router.get("/elections/:id/ballot", isAuthenticated, voteController.getBallot);

// FR7.9 / FR12.1 - stricter limit than general API on the highest-value
// endpoint in the whole system.
router.post(
  "/elections/:id/vote",
  isAuthenticated,
  voteLimiter,
  validate(castVoteSchema),
  voteController.castVote
);

module.exports = router;
