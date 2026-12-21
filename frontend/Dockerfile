FROM node:22-alpine AS development

WORKDIR /app

COPY package*.json ./

RUN npm ci

COPY . .

ENV API_PROXY_TARGET=http://backend:8080

EXPOSE 5173

CMD ["npm","run","dev","--","--host","0.0.0.0"]

FROM development AS build
RUN npm run build

FROM nginx:alpine AS production
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 5173
