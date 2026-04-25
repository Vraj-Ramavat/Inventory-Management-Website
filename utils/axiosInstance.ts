import axios from "axios";
import Cookies from "js-cookie";

const axiosInstance = axios.create({
  // Use same-origin API base path so auth cookies are always sent to the
  // current host (localhost, 127.0.0.1, tunnel URL, or production domain).
  baseURL: "/api",
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true, // Ensure cookies are sent with requests
});

axiosInstance.interceptors.request.use((config) => {
  const token = Cookies.get("session_id");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default axiosInstance;
