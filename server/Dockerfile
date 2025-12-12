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
    libreoffice \
    wget \
    default-jre \
    libreoffice-java-common \
    && apt-get clean \
    # Clean up the apt cache afterward to keep the image size small
    && rm -rf /var/lib/apt/lists/* 

RUN libreoffice --version
RUN mkdir -p /usr/local/share/fonts/
COPY fonts/TiroDevanagariHindi-Regular.ttf /usr/local/share/fonts/
COPY fonts/NotoSansBengali-Regular.ttf /usr/local/share/fonts/
COPY fonts/NotoSansGujarati-Regular.ttf /usr/local/share/fonts/
COPY fonts/NotoSansMalayalam-Regular.ttf /usr/local/share/fonts/
COPY fonts/NotoSansTamil-Regular.ttf /usr/local/share/fonts/
COPY fonts/NotoSansTelugu-Regular.ttf /usr/local/share/fonts/
COPY fonts/NotoSansKannada-Regular.ttf /usr/local/share/fonts/
COPY fonts/NotoSansJP-Regular.ttf /usr/local/share/fonts/
COPY fonts/NotoSansKR-Regular.ttf /usr/local/share/fonts/
COPY fonts/NotoSansThai-Regular.ttf /usr/local/share/fonts/
COPY fonts/NotoSansThai-Regular.ttf /usr/local/share/fonts/
COPY fonts/NotoNaskhArabic-Regular.ttf /usr/local/share/fonts/
COPY fonts/NotoSerifTibetan-Regular.ttf /usr/local/share/fonts/
COPY fonts/NotoSansOriya-Regular.ttf /usr/local/share/fonts/
COPY fonts/NotoSansGurmukhi-Regular.ttf /usr/local/share/fonts/
RUN fc-cache -fv

RUN wget https://dl.fbaipublicfiles.com/nllb/lid/lid218e.bin -O lid.218e.bin


COPY pyproject.toml .
COPY uv.lock .
COPY .python-version .

RUN uv sync --locked

COPY . .


EXPOSE 5004

CMD ["uv","run", "uvicorn","main:app","--host","0.0.0.0","--port","5004"]

