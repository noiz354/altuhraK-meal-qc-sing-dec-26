FROM python:3.12-slim
WORKDIR /app
COPY repos/datathon-ui-2026/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY repos/datathon-ui-2026/ ./
EXPOSE 8000
CMD ["python", "-m", "uvicorn", "sisanol.api.app:app", "--host", "0.0.0.0", "--port", "8000"]
