FROM node:22-alpine AS development

WORKDIR /app

COPY package*.json ./

RUN npm ci

COPY . .

ENV API_PROXY_TARGET=http://backend:8080

EXPOSE 5173

CMD ["npm","run","dev","--","--host","0.0.0.0"]

FROM development AS build
ARG VITE_POWERBI_EMBED_ENDPOINT
RUN npm run build

FROM nginx:alpine AS production
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 5173

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:5173/index.html || exit 1
