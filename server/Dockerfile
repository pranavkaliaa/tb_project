FROM python:3.12-slim 
COPY --from=ghcr.io/astral-sh/uv:0.9.2 /uv /uvx /bin/
WORKDIR /app

COPY pyproject.toml .
COPY uv.lock .
COPY .python-version .

RUN uv sync --locked

COPY . .

EXPOSE 5004

CMD ["uv","run", "uvicorn","main:app","--host","0.0.0.0","--port","5004"]

