FROM python:3.12-slim
WORKDIR /app
COPY repos/SchoolPulse-AI/pulse-agent-ai/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt flask paho-mqtt pyserial
COPY repos/SchoolPulse-AI/pulse-agent-ai/ ./pulse-agent-ai/
EXPOSE 8000
CMD ["python", "-m", "uvicorn", "pulse-agent-ai.app.main:app", "--host", "0.0.0.0", "--port", "8000"]
