"""
app.py — Main Flask application entry point.
Handles all API routes: add expense, fetch expenses, delete expense,
category breakdown, and filtered summaries. Uses Pandas for data processing.
"""

from flask import Flask, render_template, request, jsonify, Response
import pandas as pd
import os
import json
from datetime import datetime

app = Flask(__name__)
DATA_FILE = os.path.join(os.path.dirname(__file__), "expenses.json")


def load_expenses():
    if not os.path.exists(DATA_FILE):
        return []
    with open(DATA_FILE, "r") as f:
        try:
            return json.load(f)
        except json.JSONDecodeError:
            return []


def save_expenses(expenses):
    with open(DATA_FILE, "w") as f:
        json.dump(expenses, f, indent=2)


def get_dataframe(expenses):
    if not expenses:
        return pd.DataFrame(columns=["id", "amount", "category", "description", "date"])
    df = pd.DataFrame(expenses)
    df["amount"] = pd.to_numeric(df["amount"], errors="coerce").fillna(0)
    df["date"] = pd.to_datetime(df["date"], errors="coerce")
    return df


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/expenses", methods=["GET"])
def get_expenses():
    expenses = load_expenses()
    df = get_dataframe(expenses)
    start_date = request.args.get("start_date")
    end_date = request.args.get("end_date")
    if not df.empty:
        if start_date:
            df = df[df["date"] >= pd.to_datetime(start_date)]
        if end_date:
            df = df[df["date"] <= pd.to_datetime(end_date)]
    records = []
    for _, row in df.iterrows():
        records.append({
            "id": row.get("id", ""),
            "amount": float(row["amount"]),
            "category": row.get("category", ""),
            "description": row.get("description", ""),
            "date": row["date"].strftime("%Y-%m-%d") if pd.notna(row["date"]) else "",
        })
    total = float(df["amount"].sum()) if not df.empty else 0.0
    breakdown = {}
    if not df.empty:
        for cat, amt in df.groupby("category")["amount"].sum().items():
            breakdown[cat] = float(amt)
    monthly = {}
    if not df.empty:
        df["month"] = df["date"].dt.to_period("M").astype(str)
        for m, a in df.groupby("month")["amount"].sum().tail(6).items():
            monthly[m] = float(a)
    return jsonify({
        "expenses": sorted(records, key=lambda x: x["date"], reverse=True),
        "total": total,
        "breakdown": breakdown,
        "monthly": monthly,
        "count": len(records),
    })


@app.route("/api/expenses", methods=["POST"])
def add_expense():
    data = request.get_json()
    errors = []
    try:
        amount = float(data.get("amount", 0))
        if amount <= 0:
            errors.append("Amount must be positive.")
    except (ValueError, TypeError):
        errors.append("Invalid amount.")
    category = data.get("category", "").strip()
    if not category:
        errors.append("Category is required.")
    date_str = data.get("date", "").strip()
    try:
        datetime.strptime(date_str, "%Y-%m-%d")
    except ValueError:
        errors.append("Invalid date format.")
    if errors:
        return jsonify({"error": "; ".join(errors)}), 400
    expenses = load_expenses()
    new_id = str(int(datetime.now().timestamp() * 1000))
    expense = {
        "id": new_id,
        "amount": amount,
        "category": category,
        "description": data.get("description", "").strip(),
        "date": date_str,
    }
    expenses.append(expense)
    save_expenses(expenses)
    return jsonify({"success": True, "expense": expense}), 201


@app.route("/api/expenses/<expense_id>", methods=["DELETE"])
def delete_expense(expense_id):
    expenses = load_expenses()
    before = len(expenses)
    expenses = [e for e in expenses if str(e.get("id")) != str(expense_id)]
    if len(expenses) == before:
        return jsonify({"error": "Expense not found."}), 404
    save_expenses(expenses)
    return jsonify({"success": True})


@app.route("/api/categories", methods=["GET"])
def get_categories():
    expenses = load_expenses()
    cats = sorted({e.get("category", "") for e in expenses if e.get("category")})
    defaults = ["Food", "Transport", "Housing", "Health", "Entertainment",
                "Shopping", "Education", "Utilities", "Travel", "Other"]
    merged = sorted(set(cats) | set(defaults))
    return jsonify({"categories": merged})


@app.route("/api/export/csv", methods=["GET"])
def export_csv():
    expenses = load_expenses()
    df = get_dataframe(expenses)
    csv_data = df.to_csv(index=False)
    return Response(
        csv_data,
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=expenses.csv"},
    )


if __name__ == "__main__":
    app.run(debug=True, port=5000)
