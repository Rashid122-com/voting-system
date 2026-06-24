import client from "./client";

export const applyForNomination = (electionId, payload) =>
  client.post(`/elections/${electionId}/nominations`, payload).then((r) => r.data);

export const getMyNominations = (electionId) =>
  client.get(`/elections/${electionId}/nominations/mine`).then((r) => r.data);

export const uploadCandidatePhoto = (file) => {
  const formData = new FormData();
  formData.append("photo", file);
  return client
    .post("/uploads/candidate-photo", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    })
    .then((r) => r.data);
};
