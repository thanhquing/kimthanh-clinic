# Multi-stage build for production

# ============================================
# Stage 1: Backend builder
# ============================================
FROM python:3.11-slim AS backend-builder

WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    gcc \
    g++ \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements and install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy backend code
COPY backend/ ./backend/
COPY alembic/ ./alembic/
COPY alembic.ini .
COPY setup.py .

# Install the package (as root, before switching user)
RUN pip install -e .

# ============================================
# Stage 2: Frontend builder
# ============================================
FROM node:18-alpine AS frontend-builder

WORKDIR /app

# Copy package files
COPY frontend/package*.json ./

# Install ALL dependencies (devDependencies needed for build)
RUN npm ci

# Copy frontend source
COPY frontend/ ./

# Build frontend with production optimization
RUN npm run build

# ============================================
# Stage 3: Production runtime
# ============================================
FROM python:3.11-slim

# Install runtime dependencies
RUN apt-get update && apt-get install -y \
    curl \
    libpq5 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Create non-root user and necessary directories
RUN groupadd -r kimthanh && \
    useradd -r -g kimthanh kimthanh && \
    mkdir -p /app/logs /app/backups /app/uploads /app/certs && \
    chown -R kimthanh:kimthanh /app

# Copy Python dependencies and application code from builder
COPY --from=backend-builder /usr/local/lib/python3.11/site-packages /usr/local/lib/python3.11/site-packages
COPY --from=backend-builder /usr/local/bin /usr/local/bin
COPY --from=backend-builder /app/backend ./backend
COPY --from=backend-builder /app/alembic ./alembic
COPY --from=backend-builder /app/alembic.ini .
COPY --from=backend-builder /app/setup.py .

# Copy frontend build
COPY --from=frontend-builder /app/.next ./frontend/.next
COPY --from=frontend-builder /app/public ./frontend/public

# Set proper permissions
RUN chown -R kimthanh:kimthanh /app && \
    chmod -R 750 /app && \
    chmod -R 770 /app/logs /app/backups /app/uploads

# Switch to non-root user
USER kimthanh

# Set environment defaults
ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PORT=8000

# Expose port
EXPOSE 8000

# Health check
HEALTHCHECK --interval=30s --timeout=30s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:8000/health || exit 1

# Default command
CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"]