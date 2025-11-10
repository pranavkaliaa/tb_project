FROM python:3.12-slim 
COPY --from=ghcr.io/astral-sh/uv:0.9.2 /uv /uvx /bin/
WORKDIR /app
RUN apt-get update && apt-get install -y \
    libpango-1.0-0 \
    libharfbuzz0b \
    libcairo2 \
    libgobject-2.0-0 \
    libfontconfig1 \
    libgdk-pixbuf-2.0-0 \
    libpangoft2-1.0-0 \
    # Clean up the apt cache afterward to keep the image size small
    && rm -rf /var/lib/apt/lists/* 

RUN mkdir -p /usr/local/share/fonts/
COPY NotoSansDevanagari-Regular.ttf /usr/local/share/fonts/
RUN fc-cache -fv

COPY pyproject.toml .
COPY uv.lock .
COPY .python-version .

RUN uv sync --locked

COPY . .


EXPOSE 5004

CMD ["uv","run", "uvicorn","main:app","--host","0.0.0.0","--port","5004"]

