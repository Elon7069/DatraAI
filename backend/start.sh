#!/bin/bash
# Render startup script
PORT=${PORT:-8000}
echo "Starting server on 0.0.0.0:$PORT"
exec uvicorn main:app --host 0.0.0.0 --port $PORT

