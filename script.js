
// =====================================
// STORAGE HELPER
// =====================================

function getStorage(key) {
    try {
        const data = JSON.parse(localStorage.getItem(key));
        return Array.isArray(data) ? data : [];
    } catch (error) {
        return [];
    }
}

function saveStorage(key, data) {
    localStorage.setItem(key, JSON.stringify(data));
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, function(char) {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return entities[char];
    });
}


// =====================================
// TRAIN MODEL - NO PAGE RELOAD
// =====================================

const trainingForm = document.getElementById("trainingForm");
const startTrainingButton =
    document.getElementById("startTrainingButton");

if (trainingForm && startTrainingButton) {

    startTrainingButton.addEventListener("click", async function() {

        const modelName =
            document.getElementById("modelName").value.trim();

        const algorithm =
            document.getElementById("algorithm").value;

        const percentageInput =
            document.getElementById("percentage");

        const percentage = Number(percentageInput.value);

        const trainingStatus =
            document.getElementById("trainingStatus");

        if (
            !modelName ||
            !algorithm ||
            percentageInput.value.trim() === "" ||
            !Number.isFinite(percentage) ||
            percentage < 50 ||
            percentage > 90
        ) {
            trainingStatus.textContent =
                "Please enter valid model information.";
            return;
        }

        startTrainingButton.disabled = true;
        startTrainingButton.textContent = "Training...";

        trainingStatus.textContent =
            "Training model... Please wait.";

        try {

            const response = await fetch(
                "http://127.0.0.1:5000/api/train",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        model_name: modelName,
                        algorithm: algorithm,
                        percentage: percentage
                    })
                }
            );

            const data = await response.json();

            console.log("TRAINING RESPONSE:", data);

            if (!response.ok || data.status !== "success") {
                throw new Error(
                    data.error || data.message || "Training failed."
                );
            }

            trainingStatus.textContent =
                "Model Trained Successfully!\n\n" +
                "Model Name: " + data.model_name +
                "\nAlgorithm: " + data.algorithm +
                "\nTraining Data: " + percentage + "%" +
                "\nMAE: " + data.mae +
                "\nR² Score: " + data.r2 +
                "\nStatus: Ready";

            console.log("SUCCESS MESSAGE DISPLAYED");


        } catch (error) {

            console.error("Training error:", error);

            trainingStatus.textContent =
                "Training Failed: " + error.message;

        } finally {

            startTrainingButton.disabled = false;
            startTrainingButton.textContent = "Start Training";

        }

    });

}


// =====================================
// PREDICTION - LOAD MODELS FROM DATABASE
// =====================================

const selectedModel =
    document.getElementById("selectedModel");

if (selectedModel) {

    async function loadPredictionModels() {

        selectedModel.innerHTML = `
            <option value="">Loading models...</option>
        `;

        try {

            const response = await fetch(
                "http://127.0.0.1:5000/api/models"
            );

            const data = await response.json();

            if (!response.ok || data.status !== "success") {
                throw new Error(
                    data.message || "Could not load models."
                );
            }

            const readyModels = data.models.filter(model =>
                model.status.toLowerCase() === "ready"
            );

            selectedModel.innerHTML = "";

            if (readyModels.length === 0) {

                selectedModel.innerHTML = `
                    <option value="">
                        No ready models available
                    </option>
                `;

                return;
            }

            const defaultOption =
                document.createElement("option");

            defaultOption.value = "";

            defaultOption.textContent =
                "Choose a model";

            selectedModel.appendChild(defaultOption);

            readyModels.forEach(model => {

                const option =
                    document.createElement("option");

                option.value = model.model_id;

                option.textContent =
                    model.model_name + " - " + model.algorithm;

                selectedModel.appendChild(option);

            });

        } catch (error) {

            console.error(
                "Model loading error:",
                error
            );

            selectedModel.innerHTML = `
                <option value="">
                    Could not load models
                </option>
            `;

        }

    }

    loadPredictionModels();

}
// =====================================
// REAL MACHINE LEARNING PREDICTION
// =====================================

const predictionForm = document.getElementById("predictionForm");

if (predictionForm) {

    predictionForm.addEventListener("submit", async function(event) {

        event.preventDefault();

        const result = document.getElementById("predictionResult");
        const button = document.getElementById("predictionButton");

        const nameInput = document.getElementById("studentName");
        const hoursInput = document.getElementById("studyHours");
        const attendanceInput = document.getElementById("attendance");
        const previousScoreInput = document.getElementById("previousScore");
        const modelSelect = document.getElementById("selectedModel");

        const name = nameInput.value.trim();

        const studyHours = Number(hoursInput.value);
        const attendance = Number(attendanceInput.value);
        const previousScore = Number(previousScoreInput.value);

        // Validate fields

        if (
            !name ||
            !modelSelect.value ||
            hoursInput.value === "" ||
            attendanceInput.value === "" ||
            previousScoreInput.value === ""
        ) {

            result.textContent = "Please complete all fields.";
            result.style.display = "block";
            return;
        }

        if (
            studyHours < 0 || studyHours > 24 ||
            attendance < 0 || attendance > 100 ||
            previousScore < 0 || previousScore > 100
        ) {

            result.textContent = "Please enter valid values.";
            result.style.display = "block";
            return;
        }

        try {

            button.disabled = true;
            button.textContent = "Predicting...";

            result.style.display = "block";
            result.textContent = "Connecting to ML model...";

            // Send data to Flask API

            const response = await fetch(
                "http://127.0.0.1:5000/api/predict",
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                        body: JSON.stringify({
                        student_name: name,
                        model_id: Number(modelSelect.value),
                        study_hours: studyHours,
                        attendance: attendance,
                        previous_score: previousScore
                    })
                }
            );

            const data = await response.json();

            if (!response.ok || data.status !== "success") {
                throw new Error(
                    data.message || "Prediction failed."
                );
            }

            // Get real prediction from Python

            const finalScore = Number(data.predicted_score);

            let performance;

            if (finalScore >= 70) {
                performance = "Good Performance";
            } else if (finalScore >= 50) {
                performance = "Average Performance";
            } else {
                performance = "Needs Improvement";
            }

            // Save result in localStorage for existing Results page

            const newResult = {
            name: name,
            modelName: modelSelect.options[modelSelect.selectedIndex].text,
            algorithm: data.model,
            studyHours: studyHours,
            attendance: attendance,
            previousScore: previousScore,
            predictedScore: finalScore,
            performance: performance
            };

            const results = getStorage("predictionResults");

            results.push(newResult);

            saveStorage("predictionResults", results);

            // Display result

            result.style.display = "block";
            result.style.whiteSpace = "normal";

            result.innerHTML = `
                <h3>Prediction Result</h3>

                <p>
                    <strong>Selected Model:</strong>
                     ${escapeHTML(modelSelect.options[modelSelect.selectedIndex].text)}
                </p>

                <p>
                    <strong>Algorithm:</strong>
                    ${escapeHTML(data.model)}
                </p>

                <p>
                    <strong>Performance:</strong>
                    ${escapeHTML(performance)}
                </p>

                <p style="color: green; font-weight: bold;">
                    Real ML prediction completed and saved successfully!
                </p>
            `;

        } catch (error) {

            console.error("Prediction error:", error);

            result.style.display = "block";
            result.textContent =
                "Prediction failed: " + error.message;

        } finally {

            button.disabled = false;
            button.textContent = "Predict Performance";

        }

    });

}


// =====================================
// VIEW RESULTS - REAL DATABASE
// =====================================

const resultsTable =
    document.getElementById("resultsTable");

if (resultsTable) {

    const totalResults =
        document.getElementById("totalResults");

    const goodResults =
        document.getElementById("goodResults");

    const averageScore =
        document.getElementById("averageScore");

    const clearButton =
        document.getElementById("clearResults");


    async function loadResults() {

        resultsTable.innerHTML = `
            <tr>
                <td colspan="7">Loading database results...</td>
            </tr>
        `;

        try {

            const response = await fetch(
                "http://127.0.0.1:5000/api/results"
            );

            const data = await response.json();
            console.log("TRAINING RESPONSE:", data);

            if (!response.ok || data.status !== "success") {
                throw new Error(
                    data.message || "Could not load results."
                );
            }

            const results = data.results;

            // Update statistics

            totalResults.textContent = results.length;

            goodResults.textContent =
                results.filter(item =>
                    item.performance === "Good Performance"
                ).length;

            const average = results.length
                ? results.reduce((sum, item) =>
                    sum + Number(item.predicted_score || 0), 0
                ) / results.length
                : 0;

            averageScore.textContent =
                average.toFixed(2);


            // Display results table

            if (results.length === 0) {

                resultsTable.innerHTML = `
                    <tr>
                        <td colspan="7">
                            No results available yet.
                        </td>
                    </tr>
                `;

                return;
            }

            resultsTable.innerHTML = results.map(item => `

                <tr>
                    <td>${escapeHTML(item.name)}</td>

                    <td>${escapeHTML(item.model_name)}</td>

                    <td>${escapeHTML(item.study_hours ?? "-")}</td>

                    <td>${escapeHTML(
                        item.attendance === null
                            ? "-"
                            : item.attendance + "%"
                    )}</td>

                    <td>${escapeHTML(item.previous_score ?? "-")}</td>

                    <td>${escapeHTML(
                        Number(item.predicted_score).toFixed(2)
                    )}</td>

                    <td>${escapeHTML(item.performance)}</td>
                </tr>

            `).join("");

        } catch (error) {

            console.error("Results loading error:", error);

            resultsTable.innerHTML = `
                <tr>
                    <td colspan="7">
                        Could not load results:
                        ${escapeHTML(error.message)}
                    </td>
                </tr>
            `;

            totalResults.textContent = "-";
            goodResults.textContent = "-";
            averageScore.textContent = "-";

        }
    }


    // Protect real database records

    if (clearButton) {

        clearButton.addEventListener("click", function() {

            alert(
                "These results are stored in SQL Server. " +
                "Database records have not been deleted."
            );

        });

    }


    // Load results from SQL Server

    loadResults();

}



// =====================================
// MODEL MANAGEMENT - REAL DATABASE
// =====================================

const modelsTable = document.getElementById("modelsTable");

if (modelsTable) {

    const totalModels = document.getElementById("totalModels");
    const readyModels = document.getElementById("readyModels");
    const totalAlgorithms = document.getElementById("totalAlgorithms");
    const modelSearch = document.getElementById("modelSearch");
    const editContainer = document.getElementById("editModelContainer");

    let models = [];

    // Models are currently read-only because they are stored in SQL Server.
    if (editContainer) {
        editContainer.style.display = "none";
    }

    function renderModels() {

        const searchTerm = modelSearch
            ? modelSearch.value.trim().toLowerCase()
            : "";

        const filteredModels = models.filter(model =>
            String(model.model_name || "")
                .toLowerCase()
                .includes(searchTerm) ||

            String(model.algorithm || "")
                .toLowerCase()
                .includes(searchTerm)
        );

        if (totalModels) {
            totalModels.textContent = models.length;
        }

        if (readyModels) {
            readyModels.textContent = models.filter(model =>
                model.status === "Ready"
            ).length;
        }

        if (totalAlgorithms) {
            totalAlgorithms.textContent =
                new Set(models.map(model => model.algorithm)).size;
        }

        if (filteredModels.length === 0) {

            modelsTable.innerHTML = `
                <tr>
                    <td colspan="5">
                        ${models.length === 0
                            ? "No models available yet."
                            : "No matching models found."}
                    </td>
                </tr>
            `;

            return;
        }

        modelsTable.innerHTML = filteredModels.map(model => {

            const accuracy = model.accuracy === null ||
                model.accuracy === undefined
                ? "Not available"
                : (Number(model.accuracy) * 100).toFixed(2) + "%";

            return `
                <tr>
                    <td>${escapeHTML(model.model_name)}</td>

                    <td>${escapeHTML(model.algorithm)}</td>

                    <td>${escapeHTML(accuracy)}</td>

                    <td>${escapeHTML(model.status)}</td>

                    <td>
                        <span>Database Model</span>
                    </td>
                </tr>
            `;

        }).join("");
    }

    async function loadModels() {

        modelsTable.innerHTML = `
            <tr>
                <td colspan="5">Loading models from database...</td>
            </tr>
        `;

        try {

            const response = await fetch(
                "http://127.0.0.1:5000/api/models"
            );

            const data = await response.json();

            if (!response.ok || data.status !== "success") {
                throw new Error(
                    data.message || "Could not load models."
                );
            }

            models = data.models || [];

            renderModels();

        } catch (error) {

            console.error("Model loading error:", error);

            modelsTable.innerHTML = `
                <tr>
                    <td colspan="5">
                        Could not load models:
                        ${escapeHTML(error.message)}
                    </td>
                </tr>
            `;

            totalModels.textContent = "-";
            readyModels.textContent = "-";
            totalAlgorithms.textContent = "-";
        }
    }

    // Search database models

    if (modelSearch) {
        modelSearch.addEventListener("input", renderModels);
    }

    // Load models from SQL Server

    loadModels();
}

// =====================================
// DASHBOARD ANALYTICS - REAL DATABASE
// =====================================

const performanceCanvas =
    document.getElementById("performanceChart");

if (performanceCanvas) {

    async function loadDashboard() {

        const totalPredictionsElement =
            document.getElementById("dashboardTotalPredictions");

        const goodResultsElement =
            document.getElementById("dashboardGoodResults");

        const averageScoreElement =
            document.getElementById("dashboardAverageScore");

        const totalModelsElement =
            document.getElementById("dashboardTotalModels");

        const recentTable =
            document.getElementById("recentPredictions");

        try {

            const response = await fetch(
                "http://127.0.0.1:5000/api/dashboard"
            );

            const data = await response.json();

            if (!response.ok || data.status !== "success") {
                throw new Error(
                    data.message || "Could not load dashboard data."
                );
            }

            const results = data.results || [];

            // CALCULATE STATISTICS

            const totalPredictions = data.total_predictions;

            const goodCount = results.filter(item =>
                item.performance === "Good Performance"
            ).length;

            const averageCount = results.filter(item =>
                item.performance === "Average Performance"
            ).length;

            const improvementCount = results.filter(item =>
                item.performance === "Needs Improvement"
            ).length;

            const averageScore = totalPredictions
                ? results.reduce((sum, item) =>
                    sum + Number(item.predicted_score || 0), 0
                ) / totalPredictions
                : 0;

            // UPDATE DASHBOARD CARDS

            totalPredictionsElement.textContent =
                totalPredictions;

            goodResultsElement.textContent =
                goodCount;

            averageScoreElement.textContent =
                averageScore.toFixed(2);

            totalModelsElement.textContent =
                data.total_models;

            // PERFORMANCE DISTRIBUTION CHART

            if (typeof Chart !== "undefined") {

                new Chart(performanceCanvas, {

                    type: "doughnut",

                    data: {
                        labels: [
                            "Good Performance",
                            "Average Performance",
                            "Needs Improvement"
                        ],

                        datasets: [{
                            data: [
                                goodCount,
                                averageCount,
                                improvementCount
                            ],

                            backgroundColor: [
                                "#22c55e",
                                "#f59e0b",
                                "#ef4444"
                            ],

                            borderWidth: 0
                        }]
                    },

                    options: {
                        responsive: true,
                        maintainAspectRatio: false,

                        plugins: {
                            legend: {
                                position: "bottom",
                                labels: {
                                    color: "#ffffff",
                                    padding: 20
                                }
                            }
                        }
                    }

                });

                // PREDICTION SCORE CHART

                const scoreCanvas =
                    document.getElementById("scoreChart");

                if (scoreCanvas) {

                    const recentScores =
                        results.slice(0, 10).reverse();

                    new Chart(scoreCanvas, {

                        type: "bar",

                        data: {
                            labels: recentScores.map(item =>
                                item.name
                            ),

                            datasets: [{
                                label: "Predicted Score",

                                data: recentScores.map(item =>
                                    Number(item.predicted_score || 0)
                                ),

                                backgroundColor: "#6366f1",
                                borderRadius: 8
                            }]
                        },

                        options: {
                            responsive: true,
                            maintainAspectRatio: false,

                            scales: {
                                y: {
                                    beginAtZero: true,
                                    max: 100,

                                    ticks: {
                                        color: "#ffffff"
                                    },

                                    grid: {
                                        color: "rgba(255,255,255,0.1)"
                                    }
                                },

                                x: {
                                    ticks: {
                                        color: "#ffffff"
                                    },

                                    grid: {
                                        display: false
                                    }
                                }
                            },

                            plugins: {
                                legend: {
                                    labels: {
                                        color: "#ffffff"
                                    }
                                }
                            }
                        }

                    });

                }

            } else {

                console.error("Chart.js could not be loaded.");

            }

            // RECENT PREDICTIONS TABLE

            if (recentTable) {

                const recentResults =
                    results.slice(0, 5);

                if (recentResults.length === 0) {

                    recentTable.innerHTML = `
                        <tr>
                            <td colspan="4">
                                No predictions available yet.
                            </td>
                        </tr>
                    `;

                } else {

                    recentTable.innerHTML =
                        recentResults.map(item => `

                        <tr>
                            <td>${escapeHTML(item.name)}</td>
                            <td>${escapeHTML(item.model_name)}</td>
                            <td>${Number(item.predicted_score).toFixed(2)}</td>
                            <td>${escapeHTML(item.performance)}</td>
                        </tr>

                    `).join("");

                }

            }

        } catch (error) {

            console.error("Dashboard loading error:", error);

            totalPredictionsElement.textContent = "-";
            goodResultsElement.textContent = "-";
            averageScoreElement.textContent = "-";
            totalModelsElement.textContent = "-";

            if (recentTable) {

                recentTable.innerHTML = `
                    <tr>
                        <td colspan="4">
                            Could not load dashboard data:
                            ${escapeHTML(error.message)}
                        </td>
                    </tr>
                `;

            }

        }

    }

    loadDashboard();

}