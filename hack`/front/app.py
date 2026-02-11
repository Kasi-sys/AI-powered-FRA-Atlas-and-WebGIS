# Add these functions to your existing app.py

def get_national_stats():
    """Calculates average counts across all states for comparison."""
    if DATA_STORAGE.empty:
        return {"avg_high": 0, "avg_med": 0, "avg_low": 0}
    return {
        "avg_high": round(DATA_STORAGE['high'].mean(), 1),
        "avg_med": round(DATA_STORAGE['medium'].mean(), 1),
        "avg_low": round(DATA_STORAGE['low'].mean(), 1)
    }

def generate_recommendation(risk_level, high_count):
    """Generates a DSS recommendation based on data."""
    if risk_level == "High Risk":
        return "CRITICAL: Immediate audit of Gram Sabha rejection records required. Deploy field verification teams."
    elif high_count > 20:
        return "WARNING: High pending count detected. Streamline inter-departmental forest clearance."
    else:
        return "STABLE: Continue routine title distribution and focus on post-claim livelihood support."

# Update the /api/risk route to include these new insights
@app.route("/api/risk", methods=["GET"])
def get_risk_analysis():
    user_input = request.args.get("state", "").strip().lower()
    if not user_input:
        return jsonify({"error": "Missing 'state' parameter"}), 400
    
    match = DATA_STORAGE[DATA_STORAGE['state_clean'] == user_input]
    if match.empty:
        return jsonify({"error": "State not found"}), 404
    
    record = match.iloc[0]
    risk_info = calculate_risk_level(record['high'], record['medium'])
    stats = get_national_stats()
    
    return jsonify({
        "state": record['state'],
        "assessment": risk_info,
        "recommendation": generate_recommendation(risk_info, record['high']),
        "raw_counts": {
            "high": int(record['high']),
            "medium": int(record['medium']),
            "low": int(record['low'])
        },
        "national_avg": stats
    })