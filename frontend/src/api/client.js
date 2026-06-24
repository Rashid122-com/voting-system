import axios from "axios";
import { getAccessToken, setAccessToken, notifyUnauthorized } from "./tokenStore";

const client = axios.create({
  baseURL: "/api",
  withCredentials: true, // sends/receives the httpOnly refresh cookie
});

client.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// One in-flight refresh at a time, even if several requests 401 together.
let refreshPromise = null;

client.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { config, response } = error;

    const isAuthRoute = config?.url?.startsWith("/auth/");
    if (response?.status === 401 && !config._retried && !isAuthRoute) {
      config._retried = true;
      try {
        if (!refreshPromise) {
          refreshPromise = client.post("/auth/refresh").finally(() => {
            refreshPromise = null;
          });
        }
        const { data } = await refreshPromise;
        setAccessToken(data.accessToken);
        config.headers.Authorization = `Bearer ${data.accessToken}`;
        return client(config);
      } catch (refreshError) {
        setAccessToken(null);
        notifyUnauthorized();
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export default client;
