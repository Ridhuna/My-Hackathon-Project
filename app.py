from flask import Flask, render_template, request, jsonify, session, redirect
import sqlite3
from werkzeug.security import generate_password_hash, check_password_hash

app = Flask(__name__)

app.secret_key = "moodcraft-secret-key-change-this"

DATABASE = "moodcraft.db"


# ---------------- DATABASE ----------------

def get_db():
    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row
    return connection


def init_db():
    connection = get_db()

    connection.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL
        )
    """)

    connection.execute("""
        CREATE TABLE IF NOT EXISTS moods (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            date TEXT NOT NULL,
            score INTEGER NOT NULL,
            mood TEXT NOT NULL,
            emoji TEXT NOT NULL,
            note TEXT,
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    """)

    connection.commit()
    connection.close()


# ---------------- PAGES ----------------

@app.route("/")
def home():
    if "user_id" not in session:
        return redirect("/login")

    return render_template("index.html")


@app.route("/login")
def login_page():
    return render_template("login.html")


@app.route("/register")
def register_page():
    return render_template("register.html")


# ---------------- REGISTER ----------------

@app.route("/api/register", methods=["POST"])
def register():

    data = request.json

    username = data.get("username", "").strip()
    password = data.get("password", "")

    if not username or not password:
        return jsonify({
            "success": False,
            "message": "Username and password are required."
        }), 400

    if len(password) < 6:
        return jsonify({
            "success": False,
            "message": "Password must contain at least 6 characters."
        }), 400

    connection = get_db()

    try:

        hashed_password = generate_password_hash(password)

        cursor = connection.execute("""
            INSERT INTO users (username, password)
            VALUES (?, ?)
        """, (username, hashed_password))

        connection.commit()

        user_id = cursor.lastrowid

        session["user_id"] = user_id
        session["username"] = username

        return jsonify({
            "success": True
        })

    except sqlite3.IntegrityError:

        return jsonify({
            "success": False,
            "message": "Username already exists."
        }), 400

    finally:
        connection.close()


# ---------------- LOGIN ----------------

@app.route("/api/login", methods=["POST"])
def login():

    data = request.json

    username = data.get("username", "").strip()
    password = data.get("password", "")

    connection = get_db()

    user = connection.execute("""
        SELECT * FROM users
        WHERE username = ?
    """, (username,)).fetchone()

    connection.close()

    if user and check_password_hash(user["password"], password):

        session["user_id"] = user["id"]
        session["username"] = user["username"]

        return jsonify({
            "success": True
        })

    return jsonify({
        "success": False,
        "message": "Invalid username or password."
    }), 401


# ---------------- LOGOUT ----------------

@app.route("/logout")
def logout():

    session.clear()

    return redirect("/login")


# ---------------- SAVE MOOD ----------------

@app.route("/api/moods", methods=["POST"])
def add_mood():

    if "user_id" not in session:
        return jsonify({
            "message": "Please login first."
        }), 401

    data = request.json

    connection = get_db()

    connection.execute("""
        INSERT INTO moods
        (user_id, date, score, mood, emoji, note)
        VALUES (?, ?, ?, ?, ?, ?)
    """, (
        session["user_id"],
        data["date"],
        data["score"],
        data["mood"],
        data["emoji"],
        data["note"]
    ))

    connection.commit()
    connection.close()

    return jsonify({
        "success": True,
        "message": "Mood saved successfully."
    })


# ---------------- GET MOODS ----------------

@app.route("/api/moods", methods=["GET"])
def get_moods():

    if "user_id" not in session:
        return jsonify([]), 401

    connection = get_db()

    moods = connection.execute("""
        SELECT *
        FROM moods
        WHERE user_id = ?
        ORDER BY id ASC
    """, (session["user_id"],)).fetchall()

    connection.close()

    return jsonify([dict(mood) for mood in moods])


# ---------------- RESET MOODS ----------------

@app.route("/api/moods", methods=["DELETE"])
def delete_moods():

    if "user_id" not in session:
        return jsonify({
            "message": "Please login first."
        }), 401

    connection = get_db()

    connection.execute("""
        DELETE FROM moods
        WHERE user_id = ?
    """, (session["user_id"],))

    connection.commit()
    connection.close()

    return jsonify({
        "success": True
    })


# ---------------- RUN ----------------

if __name__ == "__main__":
    init_db()
    app.run(debug=True)