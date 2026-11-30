FROM node:22-alpine
WORKDIR /app
COPY repos/safeserve/package*.json ./
RUN npm install --no-audit --no-fund
COPY repos/safeserve/ ./
RUN npm run build
EXPOSE 4173
CMD ["npm", "run", "preview", "--", "--port", "4173", "--host", "0.0.0.0"]
