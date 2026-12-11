# Miço Usta Backend: sunucu görüntüsü
# Yerelde: docker compose up --build   (bkz. docs/SUNUCUYA_TASIMA.md)
FROM node:22-slim

WORKDIR /app

# Önce yalnız bağımlılıklar: kod değişince yeniden kurulmaz
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .

ENV NODE_ENV=production \
    PORT=3000 \
    UPLOAD_DIR=/app/uploads

RUN mkdir -p /app/uploads && chown -R node:node /app/uploads
USER node

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD node -e "fetch('http://localhost:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["npm", "start"]
