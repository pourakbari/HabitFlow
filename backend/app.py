from flask import Flask, jsonify
from flask_cors import CORS
import os

app = Flask(__name__)
CORS(app, resources={r"/api/*": {"origins": os.getenv("ALLOWED_ORIGINS", "https://habitflow.vercel.app").split(",")}})

@app.get("/health")
def health():
    return jsonify({"ok": True, "service": "habitflow-api"}), 200

@app.get("/api/status")
def status():
    return jsonify({"service": "HabitFlow API", "status": "online"}), 200

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.getenv("PORT", "5000")))