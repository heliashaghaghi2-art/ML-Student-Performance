
import joblib
import pandas as pd
import os
import pyodbc

# =====================================
# DATABASE CONNECTION
# =====================================

connection_string = (
    "DRIVER={ODBC Driver 18 for SQL Server};"
    "SERVER=localhost;"
    "DATABASE=MLProjectDB;"
    "Trusted_Connection=yes;"
    "TrustServerCertificate=yes;"
)

connection = pyodbc.connect(connection_string)

# =====================================
# LOAD MODEL
# =====================================

model_path = os.path.join(
    "saved_models",
    "linear_regression_model.pkl"
)

model = joblib.load(model_path)

print("ML Model Loaded Successfully!")

# =====================================
# GET STUDENT DATA
# =====================================

study_hours = float(input("Enter Study Hours: "))
attendance = float(input("Enter Attendance Percentage: "))
previous_score = float(input("Enter Previous Score: "))

# =====================================
# VALIDATE INPUT
# =====================================

if not 0 <= study_hours <= 24:
    raise ValueError("Study hours must be between 0 and 24.")

if not 0 <= attendance <= 100:
    raise ValueError("Attendance must be between 0 and 100.")

if not 0 <= previous_score <= 100:
    raise ValueError("Previous score must be between 0 and 100.")

# =====================================
# PREPARE DATA
# =====================================

student_data = pd.DataFrame([{
    "StudyHours": study_hours,
    "Attendance": attendance,
    "PreviousScore": previous_score
}])

# =====================================
# MAKE PREDICTION
# =====================================

predicted_score = model.predict(student_data)[0]

predicted_score = max(0, min(100, predicted_score))

# =====================================
# GET MODEL ID
# =====================================

cursor = connection.cursor()

cursor.execute("""
    SELECT TOP 1 ModelID
    FROM MLModels
    WHERE ModelName = ?
      AND Status = 'Ready'
    ORDER BY CreatedAt DESC, ModelID DESC
""", "Student Score Predictor")

model_row = cursor.fetchone()

if model_row is None:
    connection.close()
    raise Exception("Registered model not found in database.")

model_id = model_row[0]

# =====================================
# SAVE PREDICTION
# =====================================

cursor.execute("""
    INSERT INTO Predictions
        (StudentID, ModelID, PredictedScore)
    VALUES (?, ?, ?)
""", None, model_id, float(predicted_score))

connection.commit()
connection.close()

# =====================================
# DISPLAY RESULT
# =====================================

print("\nPREDICTION COMPLETED!")
print("---------------------")

print("Predicted Final Score:", round(predicted_score, 2))
print("Model ID:", model_id)
print("Prediction Saved in Database!")
