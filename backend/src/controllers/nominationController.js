const nominationService = require("../services/nominationService");

async function apply(req, res, next) {
  try {
    const nomination = await nominationService.applyForNomination({
      electionId: Number(req.params.electionId),
      userId: req.user.id,
      ...req.body,
      req,
    });
    res.status(201).json(nomination);
  } catch (err) {
    next(err);
  }
}

async function listMine(req, res, next) {
  try {
    const nominations = await nominationService.listMyNominations({
      electionId: Number(req.params.electionId),
      userId: req.user.id,
    });
    res.status(200).json(nominations);
  } catch (err) {
    next(err);
  }
}

async function listForAdmin(req, res, next) {
  try {
    const nominations = await nominationService.listNominationsForAdmin({
      electionId: Number(req.params.electionId),
    });
    res.status(200).json(nominations);
  } catch (err) {
    next(err);
  }
}

async function approve(req, res, next) {
  try {
    const nomination = await nominationService.approveNomination({
      nominationId: Number(req.params.id),
      actorUserId: req.user.id,
      req,
    });
    res.status(200).json(nomination);
  } catch (err) {
    next(err);
  }
}

async function reject(req, res, next) {
  try {
    const nomination = await nominationService.rejectNomination({
      nominationId: Number(req.params.id),
      rejectionReason: req.body.rejectionReason,
      actorUserId: req.user.id,
      req,
    });
    res.status(200).json(nomination);
  } catch (err) {
    next(err);
  }
}

module.exports = { apply, listMine, listForAdmin, approve, reject };
