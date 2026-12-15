# Build container to serve static content
FROM node:26 AS build
WORKDIR /src

# Build dependencies first to allow them to be cached in a docker layer
COPY Makefile package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN npm install --global "$(node -p 'require("./package.json").packageManager')"
RUN make setup

COPY . /src/
RUN make build

# Copy all compiled content into simple http server container
FROM nginx
LABEL org.opencontainers.image.source="https://github.com/internetstandards/Internet.nl-dashboard-frontend"
COPY --from=build /src/dist/ /usr/share/nginx/html/
COPY misc/default.conf /etc/nginx/conf.d/default.conf
