from flask import Flask, request, jsonify
from pymongo import MongoClient
from flask_cors import CORS
import subprocess
import time

app = Flask(__name__)
CORS(app)

client = MongoClient("mongodb+srv://poojithagedda74_db_user:Poojitha_27@cluster0.yuqgnjm.mongodb.net/")
db = client["droneDB"]
collection = db["telemetry"]

@app.route("/upload", methods=["POST"])
def upload():
    data = request.json
    collection.insert_one(data)
    return jsonify({"status": "saved"})

@app.route("/data", methods=["GET"])
def get_data():
    data = list(collection.find({}, {"_id": 0}))
    return jsonify(data)

@app.route("/latest", methods=["GET"])
def get_latest():
    doc = collection.find_one({}, {"_id": 0}, sort=[("timestamp", -1)])
    return jsonify(doc or {})

@app.route("/start-mission", methods=["POST"])
def start_mission():
    try:
        subprocess.Popen(["python3", "main.py"])
        return jsonify({"status": "mission started"})
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500

@app.route("/logs", methods=["GET"])
def get_logs():
    logs = list(db["mission_logs"].find({}, {"_id": 0}).sort("timestamp", -1).limit(50))
    return jsonify(logs)

if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0", port=5000)
