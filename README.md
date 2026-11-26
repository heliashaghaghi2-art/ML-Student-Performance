# ML Student Performance Prediction System

## Project Overview

The **ML Student Performance Prediction System** is a web-based machine learning application designed to predict students' academic performance using different machine learning algorithms.

The system allows users to train machine learning models, enter student information, generate predictions, and analyze prediction results through an interactive dashboard.

## Features

- Train machine learning models.
- Support multiple regression algorithms.
- Predict student performance based on input data.
- Select trained models for prediction.
- Store student predictions in a SQL Server database.
- View prediction history and results.
- Display model information and performance metrics.
- Interactive dashboard with statistics and charts.

## Technologies Used

### Frontend
- HTML5
- CSS3
- JavaScript

### Backend
- Python
- Flask

### Machine Learning
- Scikit-learn
- Pandas
- Joblib

### Database
- Microsoft SQL Server
- PyODBC

## Machine Learning Algorithms

The project includes the following algorithms:

- Linear Regression
- Random Forest Regressor

The application also includes Decision Tree Regressor in its available training code.

## Project Structure

```text
ML-Student-Performance/
│
├── app.py
├── train_model.py
├── predict.py
│
├── index.html
├── train.html
├── prediction.html
├── results.html
├── models.html
│
├── style.css
├── script.js
│
├── requirements.txt
├── README.md
├── .gitignore
│
└── saved_models/
    ├── linear_regression_model.pkl
    └── model_ccce269ed8c84b668bb4636f6a095830.pkl
```

## Installation

1. Clone or download the repository.

2. Install the required Python packages:

```bash
pip install -r requirements.txt
```

3. Make sure Microsoft SQL Server and the required ODBC driver are installed and configured.

4. Create and configure the `MLProjectDB` database and its required tables.

5. Check the database connection settings in `app.py`.

## Running the Application

### Start the Flask Backend

```bash
python app.py
```

The backend runs at:

```text
http://127.0.0.1:5000
```

### Start the Frontend

Open another terminal in the project directory and run:

```bash
python -m http.server 5500
```

Open the application in your browser:

```text
http://127.0.0.1:5500
```

## API Endpoints

| Endpoint | Method | Description |
|---|---|---|
| `/api/health` | GET | Check backend status |
| `/api/predict` | POST | Generate student performance predictions |
| `/api/results` | GET | Retrieve prediction results |
| `/api/dashboard` | GET | Retrieve dashboard statistics |
| `/api/models` | GET | Retrieve trained models |
| `/api/train` | POST | Train a machine learning model |

## Database

The application uses Microsoft SQL Server to store model information and student prediction records.

Main database tables include:

- Students
- MLModels
- Predictions

## Author

**Helia Shaghaghi**

## Project Purpose

This project was developed as an educational machine learning application to demonstrate the integration of web development, Python programming, machine learning algorithms, and relational database management.
