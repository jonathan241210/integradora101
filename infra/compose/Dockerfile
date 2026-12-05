FROM php:8.4-apache-bookworm AS api
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates unzip libonig-dev libzip-dev libpng-dev libjpeg62-turbo-dev libwebp-dev \
    && docker-php-ext-configure gd --with-jpeg --with-webp \
    && docker-php-ext-install -j"$(nproc)" pdo_mysql mbstring zip gd bcmath pcntl opcache \
    && rm -rf /var/lib/apt/lists/*
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
WORKDIR /var/www/arca
COPY apps/api/src/ ./
RUN mkdir -p storage/app/public storage/app/private storage/framework/cache/data \
    storage/framework/sessions storage/framework/views storage/logs bootstrap/cache media \
    && composer install --no-dev --no-interaction --prefer-dist --optimize-autoloader \
    && php artisan storage:link \
    && chown -R www-data:www-data storage bootstrap/cache media
RUN a2enmod rewrite
COPY infra/compose/api.conf /etc/apache2/sites-available/000-default.conf
COPY infra/compose/php.ini /usr/local/etc/php/conf.d/arca.ini

FROM node:22-bookworm-slim AS web-build
WORKDIR /build
COPY package.json package-lock.json tsconfig.json ./
COPY packages/ packages/
COPY apps/dashboard/ apps/dashboard/
COPY apps/pwa/ apps/pwa/
COPY apps/mobile/package.json apps/mobile/
COPY apps/mobile/local-pkgs/ apps/mobile/local-pkgs/
RUN npm ci --workspace @arca/dashboard --workspace pwa-veterinaria --include-workspace-root=false
RUN npm run build --workspace @arca/dashboard && npm run build --workspace pwa-veterinaria
COPY apps/web/src/ /portal/
RUN find /portal -name '*.html' -exec sed -i 's@http://localhost:8000/api/v1@/api/v1@g' {} + \
    && rm -rf /portal/tests \
    && find /portal -type f -name '*.php' -delete

FROM nginx:stable-alpine AS nginx
COPY --from=web-build /build/apps/dashboard/dist/ /srv/dashboard/
COPY --from=web-build /build/apps/pwa/dist/ /srv/pwa/
COPY --from=web-build /portal/ /srv/portal/
COPY infra/compose/nginx.conf /etc/nginx/conf.d/default.conf
COPY infra/compose/proxy.conf /etc/nginx/proxy-arca.conf
