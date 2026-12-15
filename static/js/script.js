
const form = document.getElementById("transactionForm");
const descriptionInput = document.getElementById("description");
const amountInput = document.getElementById("amount");
const typeInput = document.getElementById("type");
const categoryInput = document.getElementById("category");
const dateInput = document.getElementById("date");
const transactionList = document.getElementById("transactionList");

const balanceDisplay = document.getElementById("balance");
const incomeDisplay = document.getElementById("income");
const expenseDisplay = document.getElementById("expense");

// Load saved transactions
let transactions = JSON.parse(localStorage.getItem("transactions")) || [];

// Set today's date
dateInput.value = new Date().toISOString().slice(0, 10);

function saveTransactions() {
    localStorage.setItem("transactions", JSON.stringify(transactions));
}

function formatMoney(amount) {
    return "₹" + amount.toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function updateDashboard() {
    let totalIncome = 0;
    let totalExpense = 0;

    transactions.forEach(transaction => {
        if (transaction.type === "income") {
            totalIncome += transaction.amount;
        } else {
            totalExpense += transaction.amount;
        }
    });

    let balance = totalIncome - totalExpense;

    balanceDisplay.textContent = formatMoney(balance);
    incomeDisplay.textContent = formatMoney(totalIncome);
    expenseDisplay.textContent = formatMoney(totalExpense);

    renderTransactions();
}

function renderTransactions() {
    transactionList.innerHTML = "";

    if (transactions.length === 0) {
        transactionList.innerHTML = `
            <tr>
                <td colspan="6" class="empty">
                    No transactions yet
                </td>
            </tr>
        `;
        return;
    }

    transactions.forEach(transaction => {
        const row = document.createElement("tr");

        const amountClass = transaction.type === "income"
            ? "income-text"
            : "expense-text";

        const amountSign = transaction.type === "income"
            ? "+"
            : "-";

        row.innerHTML = `
            <td>${escapeHTML(transaction.description)}</td>
            <td>${escapeHTML(transaction.category)}</td>
            <td>${escapeHTML(transaction.date)}</td>
            <td>${escapeHTML(transaction.type)}</td>
            <td class="${amountClass}">
                ${amountSign}${formatMoney(transaction.amount)}
            </td>
            <td>
                <button class="delete-btn"
                    data-id="${transaction.id}">
                    Delete
                </button>
            </td>
        `;

        transactionList.appendChild(row);
    });
}

// Prevent user-entered text from becoming HTML
function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[char]));
}

// Add a transaction
form.addEventListener("submit", function(event) {
    event.preventDefault();

    const description = descriptionInput.value.trim();
    const amount = Number(amountInput.value);
    const type = typeInput.value;
    const category = categoryInput.value;
    const date = dateInput.value;

    if (!description || !Number.isFinite(amount) ||
        amount <= 0 || !date) {
        alert("Please enter valid transaction details.");
        return;
    }

    const transaction = {
        id: Date.now().toString(),
        description: description,
        amount: amount,
        type: type,
        category: category,
        date: date
    };

    transactions.unshift(transaction);

    saveTransactions();
    updateDashboard();

    form.reset();
    dateInput.value = new Date().toISOString().slice(0, 10);
});

// Delete transaction
transactionList.addEventListener("click", function(event) {
    if (!event.target.matches(".delete-btn")) return;

    const id = event.target.dataset.id;

    transactions = transactions.filter(transaction =>
        transaction.id !== id
    );

    saveTransactions();
    updateDashboard();
});

const receiptInput = document.getElementById("receiptInput");
const scanStatus = document.getElementById("scanStatus");

receiptInput.addEventListener("change", async function () {
    const file = receiptInput.files[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
        scanStatus.textContent = "Please select an image.";
        return;
    }

    scanStatus.textContent = "Reading receipt... Please wait.";

    try {
        // OCR processing
        const result = await Tesseract.recognize(
            file,
            "eng"
        );

        const text = result.data.text;
        console.log("Scanned text:", text);

        // Extract merchant/description
        const lines = text.split("\n")
            .map(line => line.trim())
            .filter(line => line.length > 2);

        if (lines.length > 0) {
            descriptionInput.value = lines[0];
        }

        // Extract amounts
        const amounts = text.match(
            /(?:₹|Rs\.?|INR)?\s*\d+(?:,\d{3})*(?:\.\d{1,2})?/gi
        );

        let selectedAmount = null;

        if (amounts) {
            const numbers = amounts.map(value =>
                Number(value.replace(/[^\d.]/g, ""))
            ).filter(value => Number.isFinite(value) && value > 0);

            // Try to identify a total amount
            const totalLine = lines.find(line =>
                /\b(grand\s*total|total|amount\s*due|net\s*amount)\b/i.test(line)
            );

            if (totalLine) {
                const lineAmounts = totalLine.match(
                    /\d+(?:,\d{3})*(?:\.\d{1,2})?/g
                );

                if (lineAmounts) {
                    selectedAmount = Number(
                        lineAmounts[lineAmounts.length - 1]
                            .replace(/,/g, "")
                    );
                }
            }

            // Fallback: use largest detected amount
            if (!selectedAmount && numbers.length > 0) {
                selectedAmount = Math.max(...numbers);
            }
        }

        if (selectedAmount && selectedAmount > 0) {
            amountInput.value = selectedAmount;
        }

        // Extract date in DD/MM/YYYY or DD-MM-YYYY format
        const dateMatch = text.match(
            /\b(\d{1,2})[\/-](\d{1,2})[\/-](\d{2,4})\b/
        );

        if (dateMatch) {
            let day = dateMatch[1].padStart(2, "0");
            let month = dateMatch[2].padStart(2, "0");
            let year = dateMatch[3];

            if (year.length === 2) {
                year = "20" + year;
            }

            const scannedDate = `${year}-${month}-${day}`;

            // Validate date
            const parsedDate = new Date(
                year, Number(month) - 1, Number(day)
            );

            if (
                parsedDate.getFullYear() === Number(year) &&
                parsedDate.getMonth() === Number(month) - 1 &&
                parsedDate.getDate() === Number(day)
            ) {
                dateInput.value = scannedDate;
            }
        }

        typeInput.value = "expense";

        scanStatus.textContent =
            "Receipt scanned! Please verify the details.";

    } catch (error) {
        console.error(error);

        scanStatus.textContent =
            "Scanning failed. Try a clearer image.";
    }
});

let incomeExpenseChart, categoryChart, trendChart;

function updateCharts() {

    if (typeof Chart === "undefined") return;

    const monthlyData = {};

    const categories = {};

    transactions.forEach(t => {

        const month = t.date.slice(0, 7);

        if (!monthlyData[month]) {
            monthlyData[month] = {
                income: 0,
                expense: 0
            };
        }

        if (t.type === "income") {
            monthlyData[month].income += t.amount;
        } else {
            monthlyData[month].expense += t.amount;

            categories[t.category] =
                (categories[t.category] || 0) + t.amount;
        }
    });

    const months = Object.keys(monthlyData).sort();

    const incomeValues = months.map(
        m => monthlyData[m].income
    );

    const expenseValues = months.map(
        m => monthlyData[m].expense
    );

    const categoryNames = Object.keys(categories);
    const categoryValues = Object.values(categories);

    // Destroy old charts before updating
    [incomeExpenseChart, categoryChart, trendChart]
        .forEach(chart => {
            if (chart) chart.destroy();
        });

    // Income vs Expenses
    incomeExpenseChart = new Chart(
        document.getElementById("incomeExpenseChart"),
        {
            type: "bar",
            data: {
                labels: months,
                datasets: [
                    {
                        label: "Income",
                        data: incomeValues,
                        backgroundColor: "#16a34a"
                    },
                    {
                        label: "Expenses",
                        data: expenseValues,
                        backgroundColor: "#dc2626"
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true
            }
        }
    );

    // Category-wise Expenses
    categoryChart = new Chart(
        document.getElementById("categoryChart"),
        {
            type: "pie",
            data: {
                labels: categoryNames,
                datasets: [{
                    data: categoryValues,
                    backgroundColor: [
                        "#2563eb",
                        "#16a34a",
                        "#f59e0b",
                        "#dc2626",
                        "#8b5cf6",
                        "#06b6d4",
                        "#ec4899"
                    ]
                }]
            },
            options: {
                responsive: true
            }
        }
    );

    // Monthly Expense Trend
    trendChart = new Chart(
        document.getElementById("trendChart"),
        {
            type: "line",
            data: {
                labels: months,
                datasets: [{
                    label: "Monthly Expenses",
                    data: expenseValues,
                    borderColor: "#2563eb",
                    backgroundColor: "rgba(37,99,235,0.15)",
                    fill: true,
                    tension: 0.3
                }]
            },
            options: {
                responsive: true
            }
        }
    );
}


// Initial display
updateDashboard();
updateCharts();

