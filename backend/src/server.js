require("dotenv").config();
const app = require("./app");
const { startElectionScheduler } = require("./jobs/electionScheduler");

const PORT = process.env.PORT || 4000;

app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`Secure Voting API listening on port ${PORT}`);
  startElectionScheduler();
});
