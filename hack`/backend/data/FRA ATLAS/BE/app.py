
import os
import pandas as pd
from flask import Flask, jsonify, request
from flask_cors import CORS
app = Flask(__name__)
CORS(app)
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
CSV_PATH = os.path.join(BASE_DIR, 'data', 'staterisk.csv')
def load_data():
    if not os.path.exists(CSV_PATH):
        print(f"CRITICAL: Dataset not found at {CSV_PATH}")
        return pd.DataFrame()
    try:
        df = pd.read_csv(CSV_PATH)
        df.columns = df.columns.str.strip().str.lower()
        df['state_clean'] = df['state'].str.strip().str.lower()
        return df
    except Exception as e:
        print(f"ERROR: Could not process CSV: {e}")
        return pd.DataFrame()
DATA_STORAGE = load_data()
@app.route("/")
def home():
    return {
        "status": "online",
        "message": "State Risk API is running.",
        "usage": "Send a GET request to /api/risk?state=YourStateName"
    }
@app.route("/api/states", methods=["GET"])
def list_states():
    if DATA_STORAGE.empty:
        return jsonify({"error": "No data loaded"}), 500
    
    state_list = sorted(DATA_STORAGE['state'].unique().tolist())
    return jsonify(state_list)
@app.route("/api/risk", methods=["GET"])
def get_risk_analysis():
    # Get state parameter from query string
    user_input = request.args.get("state", "").strip().lower()
    if not user_input:
        return jsonify({"error": "Missing 'state' parameter"}), 400
    if DATA_STORAGE.empty:
        return jsonify({"error": "Database is unavailable"}), 500
    match = DATA_STORAGE[DATA_STORAGE['state_clean'] == user_input]
    if match.empty:
        return jsonify({"error": f"State '{user_input}' not found in our records."}), 404
    record = match.iloc[0]
    risk_info = calculate_risk_level(record['high'], record['medium'])
    return jsonify({
        "state": record['state'],
        "assessment": risk_info,
        "raw_counts": {
            "high": int(record['high']),
            "medium": int(record['medium']),
            "low": int(record['low'])
        }
    })

def calculate_risk_level(high_count, med_count):
    if high_count >= 30:
        return "High Risk"
    elif med_count >= 15:
        return "Medium Risk"
    else:
        return "Low Risk"
if __name__ == "__main__":
    app.run(port=5000, debug=True)

