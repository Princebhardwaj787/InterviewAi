# Multi-stage Dockerfile for InterviewAI monorepo root
# Builds server and client in one image (Render-compatible)
FROM node:20-alpine AS builder

WORKDIR /app

# Install server dependencies
COPY server/package*.json ./server/
RUN cd server && npm install --production

# Install client dependencies and build
COPY client/package*.json ./client/
RUN cd client && npm install --legacy-peer-deps

COPY . .

ARG VITE_API_URL=https://interviewai-server.onrender.com/api
ENV VITE_API_URL=$VITE_API_URL

RUN cd client && npm run build

FROM node:20-alpine

WORKDIR /app

COPY --from=builder /app/server ./server
COPY --from=builder /app/client/dist ./client/dist
COPY --from=builder /app/client/nginx.conf ./client/nginx.conf

ENV NODE_ENV=production
ENV PORT=5000

EXPOSE 5000

# Serve static client files from server
WORKDIR /app/server
CMD ["node", "src/server.js"]
