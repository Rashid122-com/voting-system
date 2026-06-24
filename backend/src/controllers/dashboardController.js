const dashboardService = require("../services/dashboardService");

async function turnout(req, res, next) {
  try {
    const data = await dashboardService.getTurnout(Number(req.params.electionId));
    res.status(200).json(data);
  } catch (err) {
    next(err);
  }
}

async function overview(req, res, next) {
  try {
    const data = await dashboardService.getOverview();
    res.status(200).json(data);
  } catch (err) {
    next(err);
  }
}

async function exportReport(req, res, next) {
  try {
    const { electionId, type } = req.query;

    let csv;
    let filename;

    if (type === "audit") {
      csv = await dashboardService.exportAuditCsv({ electionId });
      filename = electionId ? `audit-log-election-${electionId}.csv` : "audit-log-export.csv";
    } else {
      if (!electionId) {
        const err = new Error("electionId is required for a turnout export.");
        err.status = 400;
        throw err;
      }
      csv = await dashboardService.exportTurnoutCsv(electionId);
      filename = `turnout-election-${electionId}.csv`;
    }

    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.status(200).send(csv);
  } catch (err) {
    next(err);
  }
}

module.exports = { turnout, overview, exportReport };
