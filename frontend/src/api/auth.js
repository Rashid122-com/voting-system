import client from "./client";

export const registerRequest = (payload) => client.post("/auth/register", payload).then((r) => r.data);

export const verifyRequest = (payload) => client.post("/auth/verify", payload).then((r) => r.data);

export const resendVerificationRequest = (payload) =>
  client.post("/auth/resend-verification", payload).then((r) => r.data);

export const loginRequest = (payload) => client.post("/auth/login", payload).then((r) => r.data);

export const logoutRequest = () => client.post("/auth/logout").then((r) => r.data);

export const refreshRequest = () => client.post("/auth/refresh").then((r) => r.data);
