# ==========================================
# STAGE 1: Build the React Web App
# ==========================================
FROM node:18-alpine AS frontend-build
WORKDIR /app/web

# Copy frontend package.json and install dependencies
COPY web/package*.json ./
RUN npm install

# Copy the rest of the frontend code and build it
COPY web/ ./
RUN npm run build

# ==========================================
# STAGE 2: Setup the Node Backend & Merge
# ==========================================
FROM node:18-alpine
WORKDIR /app/server

# Copy backend package.json and install dependencies
COPY server/package*.json ./
RUN npm install

# Copy the rest of the backend code
COPY server/ ./

# MAGIC TRICK: Copy the built React app from Stage 1 into the backend's 'public' folder
COPY --from=frontend-build /app/web/build ./public

# Expose the single port your backend runs on
EXPOSE 5000

# Start the Node server
CMD ["npm", "start"]