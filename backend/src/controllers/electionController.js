const electionService = require("../services/electionService");

async function create(req, res, next) {
  try {
    const election = await electionService.createElection({
      ...req.body,
      createdBy: req.user.id,
      req,
    });
    res.status(201).json(election);
  } catch (err) {
    next(err);
  }
}

async function list(req, res, next) {
  try {
    const elections = await electionService.listElections({ user: req.user });
    res.status(200).json(elections);
  } catch (err) {
    next(err);
  }
}

async function getById(req, res, next) {
  try {
    const election = await electionService.getElectionById({
      id: Number(req.params.id),
      user: req.user,
    });
    res.status(200).json(election);
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const election = await electionService.updateElection({
      id: Number(req.params.id),
      data: req.body,
      actorUserId: req.user.id,
      req,
    });
    res.status(200).json(election);
  } catch (err) {
    next(err);
  }
}

async function transitionStatus(req, res, next) {
  try {
    const election = await electionService.transitionStatus({
      id: Number(req.params.id),
      newStatus: req.body.status,
      actorUserId: req.user.id,
      req,
    });
    res.status(200).json(election);
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    const result = await electionService.deleteElection({
      id: Number(req.params.id),
      actorUserId: req.user.id,
      req,
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = { create, list, getById, update, transitionStatus, remove };
