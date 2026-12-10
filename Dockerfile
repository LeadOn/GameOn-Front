FROM node:26.15.0-alpine AS gameon-front-build
WORKDIR /app
COPY . .
RUN npm ci --legacy-peer-deps && npm run build

FROM nginx:1.30-alpine

COPY nginx.conf /etc/nginx/nginx.conf
COPY --from=gameon-front-build /app/dist/gameon-front/browser /usr/share/nginx/html

EXPOSE 80