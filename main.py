from pymongo import MongoClient
import time
import random

client = MongoClient("mongodb+srv://poojithagedda74_db_user:Poojitha_27@cluster0.yuqgnjm.mongodb.net/")

db = client["droneDB"]
collection = db["telemetry"]

print("Live telemetry started...")

while True:
    data = {
        "battery": random.randint(70, 100),
        "altitude": random.randint(10, 200),
        "speed": random.randint(0, 40),
        "timestamp": time.time()
    }

    collection.insert_one(data)
    print("Sent:", data)

    time.sleep(1)
