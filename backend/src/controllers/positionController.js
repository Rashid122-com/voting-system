const positionService = require("../services/positionService");

async function create(req, res, next) {
  try {
    const position = await positionService.addPosition({
      electionId: Number(req.params.electionId),
      ...req.body,
      actorUserId: req.user.id,
      req,
    });
    res.status(201).json(position);
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const position = await positionService.updatePosition({
      positionId: Number(req.params.id),
      data: req.body,
      actorUserId: req.user.id,
      req,
    });
    res.status(200).json(position);
  } catch (err) {
    next(err);
  }
}

async function list(req, res, next) {
  try {
    const positions = await positionService.listPositions({
      electionId: Number(req.params.electionId),
    });
    res.status(200).json(positions);
  } catch (err) {
    next(err);
  }
}

module.exports = { create, update, list };
