FROM node:22-slim AS build
WORKDIR /app
RUN npm i -g pnpm@10 --silent
COPY package.json pnpm-lock.yaml ./
ENV NODE_OPTIONS=--max-old-space-size=1536
RUN pnpm install --frozen-lockfile --config.dangerously-allow-all-builds=true
COPY . .
ARG NUXT_PUBLIC_API_BASE
ENV NUXT_PUBLIC_API_BASE=$NUXT_PUBLIC_API_BASE
RUN pnpm build

FROM node:22-slim
WORKDIR /app
COPY --from=build /app/.output ./.output
ENV NODE_ENV=production PORT=3000 HOST=0.0.0.0
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
