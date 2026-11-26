from flask import Flask, jsonify, request
import pyodbc
import joblib
import os
import pandas as pd
import uuid

from sklearn.model_selection import train_test_split
from sklearn.linear_model import LinearRegression
from sklearn.tree import DecisionTreeRegressor
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, r2_score

app = Flask(__name__)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))


# =====================================
# DATABASE CONNECTION
# =====================================

def get_connection():
    connection_string = (
        "DRIVER={ODBC Driver 18 for SQL Server};"
        "SERVER=localhost;"
        "DATABASE=MLProjectDB;"
        "Trusted_Connection=yes;"
        "TrustServerCertificate=yes;"
    )

    return pyodbc.connect(connection_string)


# =====================================
# HEALTH CHECK
# =====================================

@app.route("/api/health", methods=["GET"])
def health():
    try:
        connection = get_connection()
        cursor = connection.cursor()

        cursor.execute("SELECT DB_NAME()")
        database_name = cursor.fetchone()[0]

        connection.close()

        return jsonify({
            "status": "success",
            "message": "ML Backend is running!",
            "database": database_name
        })

    except Exception as error:
        return jsonify({
            "status": "error",
            "message": str(error)
        }), 500


# =====================================
# REAL MACHINE LEARNING PREDICTION
# =====================================

@app.route("/api/predict", methods=["POST"])
def predict():

    connection = None

    try:
        input_data = request.get_json()

        if not input_data:
            return jsonify({
                "status": "error",
                "message": "No input data received."
            }), 400

        # Get student information
        student_name = str(
            input_data.get("student_name", "Unknown Student")
        ).strip()

        if not student_name or len(student_name) > 100:
            return jsonify({
                "status": "error",
                "message": "Student name is required and must be at most 100 characters."
            }), 400

        study_hours = float(input_data["study_hours"])
        attendance = float(input_data["attendance"])
        previous_score = float(input_data["previous_score"])

        # Validate input values
        if not 0 <= study_hours <= 24:
            raise ValueError(
                "Study hours must be between 0 and 24."
            )

        if not 0 <= attendance <= 100:
            raise ValueError(
                "Attendance must be between 0 and 100."
            )

        if not 0 <= previous_score <= 100:
            raise ValueError(
                "Previous score must be between 0 and 100."
            )

        connection = get_connection()
        cursor = connection.cursor()

                # Get selected model ID from frontend

        model_id = int(input_data["model_id"])

        # Find selected trained model

        cursor.execute("""
            SELECT ModelID, ModelPath, Algorithm
            FROM MLModels
            WHERE ModelID = ?
              AND Status = 'Ready'
        """, model_id)

        model_record = cursor.fetchone()

        if model_record is None:
            raise ValueError(
                "Selected model is not available or not ready."
            )

        model_id = model_record[0]
        saved_model_path = model_record[1]
        algorithm = model_record[2]


        model_path = os.path.join(
            BASE_DIR,
            saved_model_path
        )

        if not os.path.exists(model_path):
            raise FileNotFoundError(
                "Saved model file not found."
            )

        # Load trained model
        model = joblib.load(model_path)

        student_data = pd.DataFrame([{
            "StudyHours": study_hours,
            "Attendance": attendance,
            "PreviousScore": previous_score
        }])

        # Make prediction
        predicted_score = model.predict(student_data)[0]

        predicted_score = max(
            0,
            min(100, float(predicted_score))
        )

        # Save student and get generated StudentID
        cursor.execute("""
            INSERT INTO Students (
                StudentName,
                StudyHours,
                Attendance,
                PreviousScore,
                FinalScore
            )
            OUTPUT INSERTED.StudentID
            VALUES (?, ?, ?, ?, NULL)
        """,
            student_name,
            study_hours,
            attendance,
            previous_score
        )

        student_id = cursor.fetchone()[0]

        # Save prediction linked to student and model
        cursor.execute("""
            INSERT INTO Predictions (
                StudentID,
                ModelID,
                PredictedScore
            )
            VALUES (?, ?, ?)
        """,
            student_id,
            model_id,
            predicted_score
        )

        connection.commit()

        return jsonify({
            "status": "success",
            "message": "Prediction completed successfully!",
            "student_name": student_name,
            "student_id": student_id,
            "model": algorithm,
            "model_id": model_id,
            "predicted_score": round(predicted_score, 2)
        })

    except (ValueError, KeyError, TypeError) as error:

        if connection:
            connection.rollback()

        return jsonify({
            "status": "error",
            "message": str(error)
        }), 400

    except Exception as error:

        if connection:
            connection.rollback()

        return jsonify({
            "status": "error",
            "message": str(error)
        }), 500

    finally:

        if connection:
            connection.close()




# =====================================
# GET REAL PREDICTION RESULTS
# =====================================

@app.route("/api/results", methods=["GET"])
def get_results():

    connection = None

    try:
        connection = get_connection()
        cursor = connection.cursor()

        cursor.execute("""
            SELECT
                P.PredictionID,
                S.StudentName,
                S.StudyHours,
                S.Attendance,
                S.PreviousScore,
                P.PredictedScore,
                M.ModelName,
                M.Algorithm,
                P.PredictionDate
            FROM Predictions P
            LEFT JOIN Students S
                ON P.StudentID = S.StudentID
            INNER JOIN MLModels M
                ON P.ModelID = M.ModelID
            ORDER BY P.PredictionID DESC
        """)

        rows = cursor.fetchall()

        results = []

        for row in rows:

            score = float(row.PredictedScore)

            if score >= 70:
                performance = "Good Performance"
            elif score >= 50:
                performance = "Average Performance"
            else:
                performance = "Needs Improvement"

            results.append({
                "prediction_id": row.PredictionID,
                "name": row.StudentName or "Unknown Student",
                "study_hours": row.StudyHours,
                "attendance": row.Attendance,
                "previous_score": row.PreviousScore,
                "predicted_score": round(score, 2),
                "model_name": row.ModelName,
                "algorithm": row.Algorithm,
                "performance": performance,
                "prediction_date": row.PredictionDate.isoformat()
            })

        return jsonify({
            "status": "success",
            "total": len(results),
            "results": results
        })

    except Exception as error:

        return jsonify({
            "status": "error",
            "message": str(error)
        }), 500

    finally:

        if connection:
            connection.close()




# =====================================
# DASHBOARD DATA
# =====================================

@app.route("/api/dashboard", methods=["GET"])
def get_dashboard():

    connection = None

    try:
        connection = get_connection()
        cursor = connection.cursor()

        # Get total registered models
        cursor.execute("""
            SELECT COUNT(*)
            FROM MLModels
        """)

        total_models = cursor.fetchone()[0]

        # Get prediction records
        cursor.execute("""
            SELECT
                P.PredictionID,
                S.StudentName,
                P.PredictedScore,
                M.ModelName
            FROM Predictions P
            LEFT JOIN Students S
                ON P.StudentID = S.StudentID
            INNER JOIN MLModels M
                ON P.ModelID = M.ModelID
            ORDER BY P.PredictionID DESC
        """)

        rows = cursor.fetchall()

        results = []

        for row in rows:

            score = float(row.PredictedScore)

            if score >= 70:
                performance = "Good Performance"
            elif score >= 50:
                performance = "Average Performance"
            else:
                performance = "Needs Improvement"

            results.append({
                "prediction_id": row.PredictionID,
                "name": row.StudentName or "Unknown Student",
                "predicted_score": round(score, 2),
                "model_name": row.ModelName,
                "performance": performance
            })

        return jsonify({
            "status": "success",
            "total_models": total_models,
            "total_predictions": len(results),
            "results": results
        })

    except Exception as error:

        return jsonify({
            "status": "error",
            "message": str(error)
        }), 500

    finally:

        if connection:
            connection.close()



# =====================================
# GET REAL REGISTERED MODELS
# =====================================

@app.route("/api/models", methods=["GET"])
def get_models():

    connection = None

    try:
        connection = get_connection()
        cursor = connection.cursor()

        cursor.execute("""
            SELECT
                ModelID,
                ModelName,
                Algorithm,
                Accuracy,
                Status,
                CreatedAt
            FROM MLModels
            ORDER BY CreatedAt DESC, ModelID DESC
        """)

        rows = cursor.fetchall()

        models = []

        for row in rows:

            models.append({
                "model_id": row.ModelID,
                "model_name": row.ModelName,
                "algorithm": row.Algorithm,
                "accuracy": (
                    float(row.Accuracy)
                    if row.Accuracy is not None
                    else None
                ),
                "status": row.Status,
                "created_at": (
                    row.CreatedAt.isoformat()
                    if row.CreatedAt
                    else None
                )
            })

        return jsonify({
            "status": "success",
            "total": len(models),
            "models": models
        })

    except Exception as error:

        return jsonify({
            "status": "error",
            "message": str(error)
        }), 500

    finally:

        if connection:
            connection.close()


# =====================================
# REAL MACHINE LEARNING TRAINING
# =====================================

@app.route("/api/train", methods=["POST"])
def train_model():

    connection = None
    model_file_path = None

    try:
        input_data = request.get_json()

        if not input_data:
            raise ValueError("No training data received.")

        # Get information from frontend
        model_name = str(
            input_data.get("model_name", "")
        ).strip()

        algorithm = str(
            input_data.get("algorithm", "")
        ).strip()

        percentage = int(input_data.get("percentage", 0))

        # Validate model information
        if not model_name or len(model_name) > 100:
            raise ValueError(
                "Model name is required and must be at most 100 characters."
            )

        if percentage < 50 or percentage > 90:
            raise ValueError(
                "Training percentage must be between 50 and 90."
            )

        # Select real machine learning algorithm
        algorithms = {
            "Linear Regression": LinearRegression(),

            "Decision Tree": DecisionTreeRegressor(
                random_state=42
            ),

            "Random Forest": RandomForestRegressor(
                n_estimators=100,
                random_state=42
            )
        }

        if algorithm not in algorithms:
            raise ValueError("Selected algorithm is not supported.")

        model = algorithms[algorithm]

        # Connect to database
        connection = get_connection()

        # Load valid training data
        query = """
            SELECT
                StudyHours,
                Attendance,
                PreviousScore,
                FinalScore
            FROM Students
            WHERE StudyHours IS NOT NULL
              AND Attendance IS NOT NULL
              AND PreviousScore IS NOT NULL
              AND FinalScore IS NOT NULL
        """

        data = pd.read_sql(query, connection)

        if len(data) < 5:
            raise ValueError(
                "Not enough valid student records for training."
            )

        # Prepare features and target
        X = data[
            ["StudyHours", "Attendance", "PreviousScore"]
        ]

        y = data["FinalScore"]

        # Split training and testing data
        X_train, X_test, y_train, y_test = train_test_split(
            X,
            y,
            train_size=percentage / 100,
            random_state=42
        )

        # Train model
        model.fit(X_train, y_train)

        # Evaluate model
        predictions = model.predict(X_test)

        mae = mean_absolute_error(
            y_test,
            predictions
        )

        r2 = r2_score(
            y_test,
            predictions
        )

        # Save trained model
        model_folder = os.path.join(
            BASE_DIR,
            "saved_models"
        )

        os.makedirs(
            model_folder,
            exist_ok=True
        )

        filename = f"model_{uuid.uuid4().hex}.pkl"

        model_file_path = os.path.join(
            model_folder,
            filename
        )

        joblib.dump(
            model,
            model_file_path
        )

        # Store relative path in database
        relative_model_path = os.path.join(
            "saved_models",
            filename
        )

        # Register model in SQL Server
        cursor = connection.cursor()

        cursor.execute("""
            INSERT INTO MLModels (
                ModelName,
                Algorithm,
                Accuracy,
                ModelPath,
                Status
            )
            OUTPUT INSERTED.ModelID
            VALUES (?, ?, ?, ?, ?)
        """,
            model_name,
            algorithm,
            float(r2),
            relative_model_path,
            "Ready"
        )

        model_id = cursor.fetchone()[0]

        connection.commit()

        return jsonify({
            "status": "success",
            "message": "Model trained successfully!",
            "model_id": model_id,
            "model_name": model_name,
            "algorithm": algorithm,
            "training_percentage": percentage,
            "mae": round(float(mae), 2),
            "r2": round(float(r2), 4)
        })

    except (ValueError, KeyError, TypeError) as error:

        if connection:
            connection.rollback()

        if model_file_path and os.path.exists(model_file_path):
            os.remove(model_file_path)

        return jsonify({
            "status": "error",
            "error": str(error)
        }), 400

    except Exception as error:

        if connection:
            connection.rollback()

        if model_file_path and os.path.exists(model_file_path):
            os.remove(model_file_path)

        return jsonify({
            "status": "error",
            "error": str(error)
        }), 500

    finally:

        if connection:
            connection.close()

            
# =====================================
# CORS
# =====================================

@app.after_request
def add_cors_headers(response):

    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"

    return response


# =====================================
# RUN SERVER
# =====================================

if __name__ == "__main__":
    app.run(debug=True, port=5000)
