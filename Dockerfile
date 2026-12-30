FROM node:22-bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
COPY apps ./apps
RUN npm ci && npm run prisma:generate -w apps/api && npm run build
ENV SERVE_WEB=true NODE_ENV=production
USER node
EXPOSE 4000
CMD ["sh","-c","node_modules/.bin/prisma db push --skip-generate --schema apps/api/prisma/schema.prisma && exec node apps/api/dist/server.js"]
