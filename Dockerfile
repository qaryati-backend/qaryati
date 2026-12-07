FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --ignore-scripts
COPY nest-cli.json tsconfig*.json prisma.config.ts ./
COPY src ./src
COPY migrations ./migrations
COPY public ./public
COPY scripts ./scripts
COPY data ./data
RUN npm run build && mkdir .tmp && chown node:node .tmp
USER node
EXPOSE 3000
CMD ["node_modules/.bin/tsx", "dist/main.js"]
