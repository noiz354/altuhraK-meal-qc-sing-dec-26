FROM node:22-alpine
WORKDIR /app
COPY repos/project-mbg/api/package*.json ./
RUN npm install --no-audit --no-fund
COPY repos/project-mbg/api/src ./src
COPY repos/project-mbg/db_schema_pg.sql /schema.sql
EXPOSE 5000
CMD ["node", "src/server.js"]
