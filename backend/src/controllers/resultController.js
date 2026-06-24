const resultService = require("../services/resultService");
const stepUpAuthService = require("../services/stepUpAuthService");

async function tally(req, res, next) {
  try {
    const result = await resultService.tallyElection({
      electionId: Number(req.params.id),
      actorUserId: req.user.id,
      req,
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

async function getResults(req, res, next) {
  try {
    const results = await resultService.getResults({
      electionId: Number(req.params.id),
      user: req.user,
    });
    res.status(200).json(results);
  } catch (err) {
    next(err);
  }
}

// Step 1 of the publish flow: send a confirmation code to the admin's own
// university email. Step 2 (below) requires that code back.
async function requestPublishCode(req, res, next) {
  try {
    const result = await stepUpAuthService.requestStepUpCode({
      userId: req.user.id,
      purpose: "results_publish",
      to: req.user.universityEmail,
      req,
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

async function publish(req, res, next) {
  try {
    await stepUpAuthService.verifyStepUpCode({
      userId: req.user.id,
      purpose: "results_publish",
      code: req.body.code,
    });
    const result = await resultService.publishResults({
      electionId: Number(req.params.id),
      actorUserId: req.user.id,
      req,
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = { tally, getResults, requestPublishCode, publish };
