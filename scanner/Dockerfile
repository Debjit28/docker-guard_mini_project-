# Local-only scanner service. This is the ONLY Compose service that receives
# the host Docker socket. It is never published to the host network.
ARG TRIVY_VERSION=0.76.2

FROM python:3.11-slim AS trivy-fetch
ARG TRIVY_VERSION
ARG TARGETARCH
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl tar \
 && rm -rf /var/lib/apt/lists/*
# Pinned release with published checksums; no "latest" Trivy is ever used.
RUN case "${TARGETARCH}" in \
      amd64) trivy_arch="64bit"; expected="bc0fc726e017b8927a62b2d3531d7a84ee01769daf5c99ed866dced54089fdbf" ;; \
      arm64) trivy_arch="ARM64"; expected="ab9d51f86e6a5fb936f605faff6b593ac51bc378fff4d3e8b9d58358b9c367c3" ;; \
      *) echo "Unsupported architecture: ${TARGETARCH}" >&2; exit 1 ;; \
    esac \
 && curl -fsSL -o /tmp/trivy.tar.gz \
      "https://github.com/aquasecurity/trivy/releases/download/v${TRIVY_VERSION}/trivy_${TRIVY_VERSION}_Linux-${trivy_arch}.tar.gz" \
 && echo "${expected}  /tmp/trivy.tar.gz" | sha256sum -c - \
 && tar -xzf /tmp/trivy.tar.gz -C /usr/local/bin trivy \
 && chmod 0755 /usr/local/bin/trivy \
 && /usr/local/bin/trivy --version

FROM docker:27.5.1-cli AS docker-cli

FROM python:3.11-slim
ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    TRIVY_CACHE_DIR=/var/lib/dockerguard/trivy \
    DOCKER_HOST=unix:///var/run/docker.sock \
    DOCKER_CONFIG=/tmp/dockerguard-docker

RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && mkdir -p /app/scanner /var/lib/dockerguard/trivy /tmp/dockerguard-docker

COPY --from=trivy-fetch /usr/local/bin/trivy /usr/local/bin/trivy
COPY --from=docker-cli /usr/local/bin/docker /usr/local/bin/docker
COPY scanner/scan_image.py /app/scanner/scan_image.py
COPY scanner/local_service.py /app/scanner/local_service.py

EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=5s --start-period=5s --retries=12 \
  CMD ["python3", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8080/healthz', timeout=3).read()"]

CMD ["python3", "/app/scanner/local_service.py"]
