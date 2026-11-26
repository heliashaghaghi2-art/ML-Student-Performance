
import pyodbc
import pandas as pd
import joblib
import os

from sklearn.model_selection import train_test_split
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, r2_score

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
# LOAD DATA
# =====================================

query = """
SELECT
    StudyHours,
    Attendance,
    PreviousScore,
    FinalScore
FROM Students
"""

data = pd.read_sql(query, connection)

# =====================================
# PREPARE DATA
# =====================================

X = data[[
    "StudyHours",
    "Attendance",
    "PreviousScore"
]]

y = data["FinalScore"]

X_train, X_test, y_train, y_test = train_test_split(
    X,
    y,
    test_size=0.2,
    random_state=42
)

# =====================================
# TRAIN MODEL
# =====================================

model = LinearRegression()
model.fit(X_train, y_train)

# =====================================
# EVALUATE MODEL
# =====================================

predictions = model.predict(X_test)

mae = mean_absolute_error(y_test, predictions)
r2 = r2_score(y_test, predictions)

# =====================================
# SAVE MODEL FILE
# =====================================

model_folder = "saved_models"

os.makedirs(model_folder, exist_ok=True)

model_path = os.path.join(
    model_folder,
    "linear_regression_model.pkl"
)

joblib.dump(model, model_path)

# =====================================
# SAVE MODEL INFORMATION IN DATABASE
# =====================================

cursor = connection.cursor()

cursor.execute("""
    INSERT INTO MLModels
        (ModelName, Algorithm, Accuracy, ModelPath, Status)
    VALUES (?, ?, ?, ?, ?)
""",
    "Student Score Predictor",
    "Linear Regression",
    float(r2),
    model_path,
    "Ready"
)

connection.commit()
connection.close()

# =====================================
# DISPLAY RESULTS
# =====================================

print("\nMODEL TRAINING AND SAVING COMPLETED!")
print("-------------------------------------")

print("Algorithm: Linear Regression")
print("MAE:", round(mae, 2))
print("R2 Score:", round(r2, 4))

print("\nModel File Saved:")
print(model_path)

print("\nModel Registered in MLProjectDB!")
