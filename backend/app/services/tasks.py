"""Minimal in-process background task service (MVP)."""
import uuid
import threading
from typing import Callable, Dict, Any


_tasks: Dict[str, Dict[str, Any]] = {}
_lock = threading.Lock()


def submit_task(fn: Callable[[], Any]) -> str:
    task_id = str(uuid.uuid4())
    with _lock:
        _tasks[task_id] = {"status": "queued", "result": None, "error": None}

    def runner():
        with _lock:
            _tasks[task_id]["status"] = "running"
        try:
            result = fn()
            with _lock:
                _tasks[task_id]["status"] = "done"
                _tasks[task_id]["result"] = result
        except Exception as e:
            with _lock:
                _tasks[task_id]["status"] = "error"
                _tasks[task_id]["error"] = str(e)

    thread = threading.Thread(target=runner, daemon=True)
    thread.start()
    return task_id


def get_task(task_id: str) -> Dict[str, Any]:
    with _lock:
        return _tasks.get(task_id, {"status": "not_found"})

