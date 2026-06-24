import client from "./client";

export const listElections = () => client.get("/elections").then((r) => r.data);

export const getElection = (id) => client.get(`/elections/${id}`).then((r) => r.data);
