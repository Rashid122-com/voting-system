const voteService = require("../services/voteService");

async function getBallot(req, res, next) {
  try {
    const ballot = await voteService.getBallot({
      electionId: Number(req.params.id),
      userId: req.user.id,
    });
    res.status(200).json(ballot);
  } catch (err) {
    next(err);
  }
}

async function castVote(req, res, next) {
  try {
    const result = await voteService.castVote({
      electionId: Number(req.params.id),
      userId: req.user.id,
      selections: req.body.selections,
      req,
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = { getBallot, castVote };
