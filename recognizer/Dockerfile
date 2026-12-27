FROM python:3.12-slim

WORKDIR /app

# Install system dependencies for OpenCV and RapidOCR
RUN apt-get update && apt-get install -y \
    libglib2.0-0 \
    libsm6 \
    libxext6 \
    libxrender-dev \
    libgomp1 \
    && rm -rf /var/lib/apt/lists/*

# Install uv
RUN curl -fsSL https://astral.sh/uv/install.sh | sh
ENV PATH="/root/.cargo/bin:$PATH"

# Copy project
COPY . .

# Install dependencies with uv
RUN uv sync --frozen

EXPOSE 5001

CMD ["uv", "run", "flask", "run", "--host=0.0.0.0", "--port=5001"]
