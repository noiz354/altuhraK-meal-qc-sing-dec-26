FROM node:22-alpine
WORKDIR /app
COPY repos/mbghub/package*.json repos/mbghub/pnpm-lock.yaml repos/mbghub/pnpm-workspace.yaml ./
RUN npm install --legacy-peer-deps --no-audit --no-fund
COPY repos/mbghub/ ./
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build
EXPOSE 3000
CMD ["npm", "run", "start", "--", "-p", "3000"]
