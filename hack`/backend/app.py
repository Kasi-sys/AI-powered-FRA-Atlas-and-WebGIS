import os
import sys
import pandas as pd
from flask import Flask, jsonify, request
from flask_cors import CORS
import logging

# Set up basic logging - should probably use proper logging config later
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__)
CORS(app, resources={r"/api/*": {"origins": "*"}})  # TODO: restrict origins in production

# File paths
base_dir = os.path.dirname(os.path.abspath(__file__))
data_file = os.path.join(base_dir, 'data', 'staterisk.csv')

def load_data():
    """
    Load state risk data from CSV file.
    Returns empty DataFrame if file doesn't exist or parsing fails.
    """
    if not os.path.exists(data_file):
        logger.warning(f"Data file not found: {data_file}")
        print(f"WARN: Dataset missing at {data_file}", file=sys.stderr)
        return pd.DataFrame()
    
    try:
        # Read CSV and normalize column names
        dataset = pd.read_csv(data_file)
        dataset.columns = dataset.columns.str.strip().str.lower()
        
        # Create normalized state names for lookups (lowercase, trimmed)
        dataset['state_normalized'] = dataset['state'].str.strip().str.lower()
        
        logger.info(f"Successfully loaded {len(dataset)} states from CSV")
        return dataset
    except FileNotFoundError:
        logger.error(f"CSV file not found: {data_file}")
        return pd.DataFrame()
    except pd.errors.ParserError as parse_err:
        logger.error(f"Failed to parse CSV: {parse_err}")
        return pd.DataFrame()
    except Exception as unexpected_err:
        logger.error(f"Unexpected error loading data: {unexpected_err}")
        print(f"ERROR: Data loading failed - {unexpected_err}", file=sys.stderr)
        return pd.DataFrame()

# Load database at startup
db = load_data()

# --- Routes ---

@app.route("/", methods=["GET"])
def home():
    """API info endpoint"""
    return {
        "status": "online",
        "version": "1.0",
        "message": "State Risk Assessment API",
        "endpoints": {
            "states": "/api/states",
            "risk": "/api/risk?state=StateNameHere"
        }
    }

@app.route("/api/states", methods=["GET"])
def get_states():
    """
    Returns list of all available states.
    """
    if db.empty:
        logger.warning("States endpoint called but no data loaded")
        return jsonify({"error": "Data not available", "code": "NO_DATA"}), 503
    
    try:
        # Return sorted list of state names
        state_list = sorted(db['state'].unique().tolist())
        logger.info(f"States list requested - returning {len(state_list)} states")
        return jsonify(state_list)
    except Exception as e:
        logger.error(f"Error in get_states: {e}")
        return jsonify({"error": "Internal server error"}), 500

@app.route("/api/risk", methods=["GET"])
def get_risk():
    """
    Get risk assessment for a specific state.
    
    Parameters:
        state (str): State name (case insensitive)
    
    Returns:
        JSON with risk level and counts
    """
    # Get and normalize state parameter
    state_param = request.args.get("state", "").strip().lower()

    # Validate input
    if not state_param or len(state_param) < 2:
        return jsonify({
            "error": "Invalid state parameter",
            "message": "State parameter is required and must be at least 2 characters"
        }), 400

    # Check if data is loaded
    if db.empty:
        logger.error("Risk endpoint called with no data loaded")
        return jsonify({"error": "Service unavailable - data not loaded"}), 503

    # Search for state in database
    matching_states = db[db['state_normalized'] == state_param]

    # Handle not found
    if matching_states.empty:
        logger.info(f"State not found: {state_param}")
        return jsonify({
            "error": f"State '{state_param.title()}' not found",
            "message": "Check spelling or use /api/states to see available states"
        }), 404

    # Get the record (should only be one match due to normalized lookup)
    record = matching_states.iloc[0]
    
    # Calculate risk level based on counts
    # NOTE: These thresholds (30 for high, 15 for medium) were set by business
    # based on 2024 risk assessment framework. Might need adjustment in future.
    risk_level = _calculate_risk_level(
        high_count=record['high'],
        medium_count=record['medium']
    )

    # Build response
    response = {
        "state": record['state'],  # Return original case
        "assessment": risk_level,
        "raw_counts": {
            "high": int(record['high']),
            "medium": int(record['medium']),
            "low": int(record['low'])
        },
        "timestamp": pd.Timestamp.now().isoformat()
    }
    
    logger.info(f"Risk assessment returned for {record['state']}: {risk_level}")
    return jsonify(response), 200

def _calculate_risk_level(high_count, medium_count):
    """
    Determine risk level based on counts.
    
    Business Logic:
    - HIGH RISK: 30+ high-risk items (critical issues that need immediate attention)
    - MEDIUM RISK: 15+ medium-risk items (should be addressed within quarter)
    - LOW RISK: Everything else (manageable situation)
    
    These numbers came from stakeholder meetings - don't change without review.
    """
    try:
        high_val = int(high_count) if high_count else 0
        med_val = int(medium_count) if medium_count else 0
        
        if high_val >= 30:
            return "High Risk"
        elif med_val >= 15:
            return "Medium Risk"
        else:
            return "Low Risk"
    except (ValueError, TypeError) as e:
        logger.error(f"Error calculating risk level: {e}")
        return "Unknown"

# Error handlers
@app.errorhandler(404)
def not_found(error):
    return jsonify({"error": "Endpoint not found"}), 404

@app.errorhandler(500)
def internal_error(error):
    logger.error(f"Internal server error: {error}")
    return jsonify({"error": "Internal server error"}), 500

if __name__ == "__main__":
    # Check if data loaded successfully
    if db.empty:
        print("WARNING: Starting server with no data loaded!", file=sys.stderr)
        print(f"Expected data file at: {data_file}", file=sys.stderr)
    
    # Run Flask dev server
    print(f"Starting FRA Risk Assessment API on port 5000...")
    print(f"Data loaded: {len(db)} states" if not db.empty else "WARNING: No data loaded")
    app.run(host='localhost', port=5000, debug=True, use_reloader=True)

