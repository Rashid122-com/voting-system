import client from "./client";

export const getResults = (electionId) => client.get(`/elections/${electionId}/results`).then((r) => r.data);
