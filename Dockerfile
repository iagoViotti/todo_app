FROM node:20-bookworm
# Dependências gráficas e de sistema exigidas pelo Electron no Linux (Ubuntu/Debian)

RUN apt-get update && apt-get install -y --no-install-recommends \
  libgtk-3-0 \
  libnotify4 \
  libnss3 \
  libxss1 \
  libxtst6 \
  xdg-utils \
  libatspi2.0-0 \
  libdrm2 \
  libgbm1 \
  libasound2 \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install
COPY . .
CMD ["npm", "run", "dev:docker"]