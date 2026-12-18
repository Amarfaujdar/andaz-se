FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /worker
RUN apt-get update && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 && rm -rf /var/lib/apt/lists/*
COPY requirements.txt ./
RUN python -m pip install --no-cache-dir -r requirements.txt
COPY install_translation.py ./
RUN python install_translation.py
COPY app/ app/
USER 10001
ENV HOST=0.0.0.0
EXPOSE 8000
CMD ["python", "-m", "app.main"]
