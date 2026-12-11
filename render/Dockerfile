FROM ghcr.io/danny-avila/librechat:latest

USER root
COPY render/librechat.yaml /app/librechat.yaml
COPY render/canvil-usage.js /app/client/dist/canvil-usage.js

RUN sed -i 's|</body>|<script src="/canvil-usage.js" defer></script></body>|' /app/client/dist/index.html

ENV HOST=0.0.0.0
EXPOSE 3080
