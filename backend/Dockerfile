FROM node:20-alpine

WORKDIR /app

# Copy package files
COPY package.json package-lock.json* ./

# Install dependencies
RUN npm ci

# Copy application
COPY src ./src

# Create data directory
RUN mkdir -p data

EXPOSE 3000

CMD ["npm", "start"]
