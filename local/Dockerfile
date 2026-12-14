FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
COPY ops/requirements.txt ops/requirements.txt
RUN pip install --no-cache-dir -r ops/requirements.txt
COPY . .
CMD ["python","-m","uvicorn","services.api.app:app","--host","0.0.0.0","--port","8077"]
