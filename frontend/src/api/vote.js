import client from "./client";

export const getBallot = (electionId) => client.get(`/elections/${electionId}/ballot`).then((r) => r.data);

export const castVote = (electionId, selections) =>
  client.post(`/elections/${electionId}/vote`, { selections }).then((r) => r.data);
