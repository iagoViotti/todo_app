FROM node:20-bookworm-slim

# Dependencias nativas do Electron, X11, D-Bus, libnotify e System Tray no Linux
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    dbus \
    libasound2 \
    libatspi2.0-0 \
    libayatana-appindicator3-1 \
    libdrm2 \
    libgbm1 \
    libgtk-3-0 \
    libnotify4 \
    libnss3 \
    libsecret-1-0 \
    libx11-xcb1 \
    libxcb-dri3-0 \
    libxcomposite1 \
    libxdamage1 \
    libxfixes3 \
    libxkbcommon0 \
    libxrandr2 \
    libxshmfence1 \
    libxss1 \
    libxtst6 \
    xdg-utils \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
RUN npm ci --ignore-scripts=false

COPY . .

ENV NODE_ENV=development

# --no-sandbox e --disable-gpu evitam falhas de namespace e aceleracao dentro do Docker
CMD ["npx", "electron-vite", "dev", "--", "--no-sandbox", "--disable-gpu"]