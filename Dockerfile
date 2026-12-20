FROM node:24-bookworm-slim AS build
WORKDIR /srv/web
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm install --global pnpm@10.28.0
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
ARG NEXT_PUBLIC_API_URL=http://localhost:8100
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
RUN pnpm build

FROM node:24-bookworm-slim
WORKDIR /srv/web
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
COPY --chown=node:node --from=build /srv/web/.next ./.next
COPY --from=build /srv/web/public ./public
COPY --from=build /srv/web/node_modules ./node_modules
COPY --from=build /srv/web/package.json ./
USER node
EXPOSE 3100
CMD ["node","node_modules/next/dist/bin/next","start","--hostname","0.0.0.0","--port","3100"]
