import { io } from "socket.io-client";
import { TOKEN_KEY } from "./api.js";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export const SOCKET_URL = API_URL.replace(/\/api\/?$/, "");

export const createPeerSocket = () => {
  const token = localStorage.getItem(TOKEN_KEY);

  return io(SOCKET_URL, {
    auth: { token },
    autoConnect: false,
    transports: ["websocket", "polling"],
  });
};
