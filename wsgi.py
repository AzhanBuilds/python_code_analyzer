"""
WSGI Entrypoint for Python Code Analyzer.
Suitable for Gunicorn (Linux/Container), Waitress (Windows/Cross-platform), or other WSGI servers.
"""
import os
import sys

# Ensure repository root is on sys.path
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from backend.app import create_app

app = create_app()

if __name__ == "__main__":
    host = os.getenv("FLASK_HOST", "0.0.0.0")
    port = int(os.getenv("PORT", os.getenv("FLASK_PORT", 5000)))

    # On Windows or standalone CLI, serve via Waitress if available
    try:
        from waitress import serve
        print(f"Starting Python Code Analyzer via Waitress WSGI on http://{host}:{port}")
        serve(app, host=host, port=port)
    except ImportError:
        print(f"Waitress not installed. Starting fallback dev server on http://{host}:{port}")
        app.run(host=host, port=port)
