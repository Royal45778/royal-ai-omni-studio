FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=8080
COPY package.json ./
COPY dist ./dist
COPY server ./server
COPY api ./api
COPY firebase-applet-config.json ./
EXPOSE 8080
CMD ["node", "server/proxy.js"]
