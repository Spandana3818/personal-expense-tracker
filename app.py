from flask import Flask, render_template, request, jsonify
from flask_sqlalchemy import SQLAlchemy
from datetime import datetime

app = Flask(__name__)

app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///expenses.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

db = SQLAlchemy(app)


class Transaction(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(100), nullable=False)
    amount = db.Column(db.Float, nullable=False)
    category = db.Column(db.String(50))
    type = db.Column(db.String(20))
    date = db.Column(db.String(20), default=lambda: datetime.now().strftime("%Y-%m-%d"))


with app.app_context():
    db.create_all()


@app.route('/')
def home():
    return render_template('index.html')


@app.route('/add_transaction', methods=['POST'])
def add_transaction():
    data = request.get_json()

    transaction = Transaction(
        title=data['title'],
        amount=float(data['amount']),
        category=data.get('category', 'Other'),
        type=data['type']
    )

    db.session.add(transaction)
    db.session.commit()

    return jsonify({"message": "Transaction added successfully"})


@app.route('/transactions')
def get_transactions():
    transactions = Transaction.query.all()

    return jsonify([
        {
            "id": t.id,
            "title": t.title,
            "amount": t.amount,
            "category": t.category,
            "type": t.type,
            "date": t.date
        }
        for t in transactions
    ])


if __name__ == '__main__':
    app.run(debug=True)